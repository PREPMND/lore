import { Router } from 'express';
import { db, prep } from './db.js';
import { requireUser } from './auth.js';
import { isPremium } from './premium.js';
import { PATTERNS, QUESTION_PATTERN, matchGuess } from './patterns.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const env=(k) => process.env[k]||'';

db.exec(`CREATE TABLE IF NOT EXISTS content.patterns (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, topic TEXT NOT NULL, family TEXT NOT NULL, aliases TEXT NOT NULL DEFAULT '[]', summary TEXT NOT NULL DEFAULT ''
)`);
try {
  db.exec('ALTER TABLE content.questions ADD COLUMN pattern_id TEXT');
} catch {}
db.exec(`CREATE TABLE IF NOT EXISTS drill_sets (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, items TEXT NOT NULL,
  started_at TEXT DEFAULT CURRENT_TIMESTAMP, finished_at TEXT
);
CREATE TABLE IF NOT EXISTS drill_answers (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, set_id INTEGER NOT NULL, question_id INTEGER NOT NULL,
  pattern_id TEXT NOT NULL, verdict TEXT NOT NULL, guess TEXT NOT NULL DEFAULT '', seconds INTEGER, judged_by TEXT NOT NULL DEFAULT 'match', at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS drill_answers_user ON drill_answers(user_id, at);`);

const upsertPattern=db.prepare(
  'INSERT OR REPLACE INTO content.patterns (id, name, topic, family, aliases, summary) VALUES (?,?,?,?,?,?)',
);
for (const [id, name, topic, family, aliases, summary] of PATTERNS)
  upsertPattern.run(id, name, topic, family, JSON.stringify(aliases), summary);
const setPattern=db.prepare(
  "UPDATE content.questions SET pattern_id=? WHERE source='leetcode' AND source_id=? AND pattern_id IS NULL",
);
for (const [slug, p] of Object.entries(QUESTION_PATTERN)) setPattern.run(p, slug);

const SET_SIZE=4,
  SECONDS=60,
  AI_PER_USER=20;
const aiConfigured=() => !!(env('DRILL_AI_URL')&&env('DRILL_AI_KEY')&&env('DRILL_AI_MODEL'));
const aiUsedToday=(uid) =>
  get(
    "SELECT COUNT(*) n FROM drill_answers WHERE judged_by='ai' AND date(at)=date('now')"+
      (uid ? ' AND user_id=?' : ''),
    ...(uid ? [uid] : []),
  ).n;

async function aiJudge(guess, pattern) {
  const r=await fetch(`${env('DRILL_AI_URL').replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env('DRILL_AI_KEY')}` },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      model: env('DRILL_AI_MODEL'),
      temperature: 0,
      max_tokens: 120,
      messages: [
        {
          role: 'system',
          content:
            'You grade a student\'s guess of the algorithm pattern behind a coding problem. Reply with JSON only: {"verdict":"spot_on|close|partial|off","why":"one short sentence in simple English, max 18 words"}. spot_on = same technique in other words. close = right idea, missing the key detail. partial = related but would not solve it efficiently. off = a different technique.',
        },
        {
          role: 'user',
          content: `Correct pattern: ${pattern.name}\nWhat it means: ${pattern.summary}\nOther names: ${pattern.aliases.join(', ')}\nStudent's guess: ${String(guess).slice(0, 200)}`,
        },
      ],
    }),
  });
  if (!r.ok) throw new Error(`AI ${r.status}`);
  const text=(await r.json())?.choices?.[0]?.message?.content||'';
  const j=JSON.parse(/\{[\s\S]*\}/.exec(text)?.[0]||'{}');
  if (!['spot_on', 'close', 'partial', 'off'].includes(j.verdict)) throw new Error('AI reply');
  return { verdict: j.verdict, why: String(j.why||'').slice(0, 160) };
}

const patternOf=(id) => {
  const p=get('SELECT * FROM content.patterns WHERE id=?', id);
  return p&&{ ...p, aliases: JSON.parse(p.aliases) };
};

export const drills=Router();
drills.use(requireUser);
drills.use((req, res, next) =>
  isPremium(req.user)
    ? next()
    : res.status(402).json({ error: 'Pattern drills come with Premium.', premium: true }),
);

drills.get('/', (req, res) => {
  const stats=all(
    `SELECT a.pattern_id id, p.name, COUNT(*) n, SUM(a.verdict='spot_on') spot, SUM(a.verdict IN ('close','partial')) near
    FROM drill_answers a JOIN content.patterns p ON p.id=a.pattern_id WHERE a.user_id=? GROUP BY a.pattern_id ORDER BY (1.0*SUM(a.verdict='spot_on')/COUNT(*)), n DESC`,
    req.user.id,
  );
  const total=get(
    "SELECT COUNT(*) n, SUM(verdict='spot_on') spot, AVG(CASE WHEN verdict<>'timeout' THEN seconds END) secs FROM drill_answers WHERE user_id=?",
    req.user.id,
  );
  res.json({
    stats,
    total,
    pool: get(
      `SELECT COUNT(DISTINCT q.id) n FROM questions q JOIN variants v ON v.question_id=q.id AND v.status='published' WHERE q.status='published' AND q.pattern_id IS NOT NULL`,
    ).n,
    ai: aiConfigured(),
    seconds: SECONDS,
  });
});

drills.post('/start', (req, res) => {
  const picks=all(
    `SELECT q.id question_id, (SELECT v.id FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY random() LIMIT 1) variant_id
    FROM questions q WHERE q.status='published' AND q.pattern_id IS NOT NULL AND EXISTS (SELECT 1 FROM variants v WHERE v.question_id=q.id AND v.status='published')
    ORDER BY EXISTS (SELECT 1 FROM drill_answers a WHERE a.user_id=? AND a.question_id=q.id AND a.at > datetime('now','-7 days')), random() LIMIT ?`,
    req.user.id,
    SET_SIZE,
  );
  if (picks.length<SET_SIZE)
    return res.status(409).json({ error: 'Not enough scenarios yet for a drill.' });
  const id=Number(
    run(
      'INSERT INTO drill_sets (user_id, items) VALUES (?,?)',
      req.user.id,
      JSON.stringify(picks.map((p) => ({ ...p, served: Date.now() }))),
    ).lastInsertRowid,
  );
  res.json({
    id,
    seconds: SECONDS,
    items: picks.map((p, i) => {
      const v=get('SELECT title, scenario, statement FROM variants WHERE id=?', p.variant_id);
      return { index: i, title: v.title, scenario: v.scenario, statement: v.statement };
    }),
  });
});

drills.post('/:id/answer', async (req, res) => {
  const set=get('SELECT * FROM drill_sets WHERE id=? AND user_id=?',+req.params.id, req.user.id);
  if (!set) return res.status(404).json({ error: 'Drill not found.' });
  const items=JSON.parse(set.items),
    i=Number(req.body?.index),
    item=items[i];
  if (!item) return res.status(400).json({ error: 'No such question in this drill.' });
  if (item.verdict) return res.status(409).json({ error: 'Already answered.' });
  if (i>0&&!items[i-1].verdict) return res.status(400).json({ error: 'Answer in order.' });
  const q=get(
    'SELECT id, title, source_url, difficulty, pattern_id, approach, topic_id FROM questions WHERE id=?',
    item.question_id,
  );
  const pattern=patternOf(q.pattern_id);
  const guess=String(req.body?.guess||'')
    .trim()
    .slice(0, 200);
  const served=i>0 ? items[i-1].answered||item.served : item.served;
  const seconds=Math.round((Date.now()-served)/1000);
  let verdict,
    why='',
    judgedBy='match';
  if (!guess||seconds>SECONDS+5) verdict='timeout';
  else {
    verdict=matchGuess(guess, pattern);
    if (
      !verdict&&
      aiConfigured()&&
      aiUsedToday(req.user.id)<AI_PER_USER&&
      aiUsedToday()<+(env('DRILL_AI_DAILY_LIMIT')||500)
    ) {
      try {
        ({ verdict, why }=await aiJudge(guess, pattern));
        judgedBy='ai';
      } catch {
        verdict=null;
      }
    }
    if (!verdict) verdict='off';
  }
  item.verdict=verdict;
  item.answered=Date.now();
  const done=items.every((x) => x.verdict);
  run(
    'UPDATE drill_sets SET items=?, finished_at=? WHERE id=?',
    JSON.stringify(items),
    done ? new Date().toISOString() : null,
    set.id,
  );
  run(
    'INSERT INTO drill_answers (user_id, set_id, question_id, pattern_id, verdict, guess, seconds, judged_by) VALUES (?,?,?,?,?,?,?,?)',
    req.user.id,
    set.id,
    q.id,
    pattern.id,
    verdict,
    guess,
    Math.min(seconds, 999),
    judgedBy,
  );
  const topic=get('SELECT slug, name FROM topics WHERE id=?', q.topic_id);
  res.json({
    verdict,
    why,
    judged_by: judgedBy,
    seconds,
    done,
    reveal: {
      question_id: q.id,
      title: q.title,
      difficulty: q.difficulty,
      source_url: q.source_url,
      topic,
      pattern: {
        id: pattern.id,
        name: pattern.name,
        summary: pattern.summary,
        aliases: pattern.aliases.slice(0, 4),
      },
      approach: q.approach||'',
    },
  });
});
