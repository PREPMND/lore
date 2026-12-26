import { Router } from 'express';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { db, prep } from './db.js';
import { requireUser, isMember } from './auth.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const env=(k, d='') => (process.env[k]||d).trim();
const nowSql=() => new Date().toISOString().slice(0, 19).replace('T', ' ');
const day=() => new Date().toISOString().slice(0, 10);

for (const col of [
  'ai_plus_until TEXT',
  'ai_bonus INTEGER DEFAULT 0',
  'potion_rolled_at TEXT',
  'potion_claimed_at TEXT',
]) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}
db.exec(`
CREATE TABLE IF NOT EXISTS ai_scenarios (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT, slug TEXT, question_id INTEGER, title TEXT NOT NULL, body TEXT NOT NULL, day TEXT NOT NULL, used TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ai_scenarios_user_day ON ai_scenarios(user_id, day);
CREATE TABLE IF NOT EXISTS potion_tokens (
  hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL, claimed_at TEXT
);`);

export const DAILY={ premium: 5, plus: 10 };
const configured=() => !!(env('CF_ACCOUNT_ID')&&env('CF_API_TOKEN'));
const plusActive=(u) => !!u.ai_plus_until&&u.ai_plus_until>nowSql();

export function quota(u) {
  const limit=
    u.role==='admin' ? 50 : plusActive(u) ? DAILY.plus : isMember(u) ? DAILY.premium : 0;
  const used=get(
    "SELECT COUNT(*) n FROM ai_scenarios WHERE user_id=? AND day=? AND used='daily'",
    u.id,
    day(),
  ).n;
  return {
    limit,
    used,
    left: Math.max(0, limit-used),
    bonus: u.ai_bonus||0,
    plus: plusActive(u),
    plus_until: u.ai_plus_until||null,
    configured: configured(),
  };
}

export function grantAiPlus(userId, days) {
  const u=get('SELECT ai_plus_until FROM users WHERE id=?', userId);
  const from=
    u?.ai_plus_until&&u.ai_plus_until>nowSql()
      ? new Date(u.ai_plus_until.replace(' ', 'T')+'Z')
      : new Date();
  const until=new Date(from.getTime()+days*864e5)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ');
  run('UPDATE users SET ai_plus_until=? WHERE id=?', until, userId);
  return until;
}

const SYSTEM=`You write original online-assessment style coding problems. Given a classic algorithm problem, write a NEW scenario
that tests the same pattern but never names the original problem, the platform, or the pattern. House style: a realistic
workplace story with some irrelevant detail, an exact function signature, strict input and output, and constraints that force
the intended time complexity. Reply with JSON only, no prose, exactly these keys:
{"title": string (max 70 chars), "story": string (2-4 short paragraphs), "signature": string (one Java-style signature),
"input": string, "output": string, "constraints": string, "examples": [{"input": string, "output": string, "explain": string}]}`;

async function callModel(problem) {
  const model=env('CF_AI_MODEL', '@cf/meta/llama-3.3-70b-instruct-fp8-fast');
  const r=await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env('CF_ACCOUNT_ID')}/ai/run/${model}`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(45000),
      headers: {
        authorization: `Bearer ${env('CF_API_TOKEN')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        max_tokens: 1400,
        temperature: 0.8,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: problem },
        ],
      }),
    },
  );
  const j=await r.json().catch(() => null);
  if (!r.ok||!j?.success) throw new Error('model');
  const text=
    typeof j.result?.response==='string'
      ? j.result.response
      : JSON.stringify(j.result?.response??'');
  const m=text.match(/\{[\s\S]*\}/);
  const o=JSON.parse(m ? m[0] : text);
  const s=(v, n) =>
    String(v??'')
      .trim()
      .slice(0, n);
  const out={
    title: s(o.title, 70),
    story: s(o.story, 4000),
    signature: s(o.signature, 200),
    input: s(o.input, 1500),
    output: s(o.output, 1000),
    constraints: s(o.constraints, 1000),
    examples: (Array.isArray(o.examples) ? o.examples : []).slice(0, 3).map((e) => ({
      input: s(e?.input, 600),
      output: s(e?.output, 300),
      explain: s(e?.explain, 600),
    })),
  };
  if (!out.title||!out.story||!out.signature) throw new Error('shape');
  return out;
}

export const ai=Router();
ai.get('/quota', requireUser, (req, res) => res.json(quota(req.user)));
ai.get('/scenarios', requireUser, (req, res) =>
  res.json(
    all(
      'SELECT id, source, slug, question_id, title, body, created_at FROM ai_scenarios WHERE user_id=? ORDER BY id DESC LIMIT 100',
      req.user.id,
    ).map((r) => ({ ...r, body: JSON.parse(r.body) })),
  ),
);

ai.post('/scenario', requireUser, async (req, res) => {
  const u=req.user,
    q=quota(u);
  if (!q.configured)
    return res.status(503).json({ error: 'AI scenarios are not switched on yet.' });
  if (!u.email_verified&&u.role!=='admin')
    return res.status(403).json({ error: 'Verify your email to use AI scenarios.', verify: true });
  const useBonus=q.left===0;
  if (useBonus&&q.bonus<1)
    return res.status(429).json({
      error: q.limit ? "You've used today's AI scenarios." : 'AI scenarios are part of Premium.',
      limit: q.limit,
      plus: q.plus,
    });

  let title='',
    statement='',
    source=null,
    slug=null,
    qid=null;
  if (req.body?.question_id) {
    const qq=get(
      "SELECT id, title, CASE WHEN origin='imported' THEN '' ELSE statement END statement FROM questions WHERE id=? AND status='published' AND premium=0",
      +req.body.question_id,
    );
    if (!qq) return res.status(404).json({ error: 'Question not found.' });
    ({ title, statement }=qq);
    qid=qq.id;
  } else {
    const ps=get(
      'SELECT source, slug, title FROM platform_solves WHERE user_id=? AND source=? AND slug=?',
      u.id,
      String(req.body?.source||''),
      String(req.body?.slug||''),
    );
    if (!ps) return res.status(404).json({ error: 'That problem is not in your solved log.' });
    ({ source, slug, title }=ps);
  }

  const used=useBonus ? 'bonus' : 'daily';
  if (
    useBonus&&
    !run('UPDATE users SET ai_bonus=ai_bonus-1 WHERE id=? AND ai_bonus>0', u.id).changes
  )
    return res.status(429).json({ error: 'No AI credits left.' });
  const row=run(
    'INSERT INTO ai_scenarios (user_id, source, slug, question_id, title, body, day, used) VALUES (?,?,?,?,?,?,?,?)',
    u.id,
    source,
    slug,
    qid,
    'Drafting…',
    '{}',
    day(),
    used,
  );
  if (
    !useBonus&&
    get(
      "SELECT COUNT(*) n FROM ai_scenarios WHERE user_id=? AND day=? AND used='daily'",
      u.id,
      day(),
    ).n>q.limit
  ) {
    run('DELETE FROM ai_scenarios WHERE id=?', row.lastInsertRowid);
    return res.status(429).json({ error: "You've used today's AI scenarios." });
  }
  try {
    const body=await callModel(
      `Original problem: ${title}\n${String(statement||'').slice(0, 2500)}`,
    );
    run(
      'UPDATE ai_scenarios SET title=?, body=? WHERE id=?',
      body.title,
      JSON.stringify(body),
      row.lastInsertRowid,
    );
    res.json({
      id: Number(row.lastInsertRowid),
      ...body,
      quota: quota(get('SELECT * FROM users WHERE id=?', u.id)),
    });
  } catch {
    run('DELETE FROM ai_scenarios WHERE id=?', row.lastInsertRowid);
    if (useBonus) run('UPDATE users SET ai_bonus=ai_bonus+1 WHERE id=?', u.id);
    res
      .status(502)
      .json({ error: 'The scenario could not be drafted. Your credit was not used; try again.' });
  }
});

const POTION_ODDS=60;
const sha=(t) => createHash('sha256').update(t).digest('hex');
ai.post('/potion/roll', requireUser, (req, res) => {
  const u=req.user,
    now=Date.now();
  const iso=(ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  if (!u.email_verified||!u.created_at||u.created_at>iso(now-3*864e5))
    return res.json({});
  if (u.potion_claimed_at&&u.potion_claimed_at>iso(now-7*864e5)) return res.json({});

  if (
    !run(
      'UPDATE users SET potion_rolled_at=? WHERE id=? AND (potion_rolled_at IS NULL OR potion_rolled_at < ?)',
      iso(now),
      u.id,
      iso(now-10*60e3),
    ).changes
  )
    return res.json({});
  if (randomInt(POTION_ODDS)!==0) return res.json({});
  const token=randomBytes(24).toString('hex');
  run(
    'INSERT INTO potion_tokens (hash, user_id, expires_at) VALUES (?,?,?)',
    sha(token),
    u.id,
    iso(now+120e3),
  );
  res.json({ token });
});
ai.post('/potion/claim', requireUser, (req, res) => {
  const t=get('SELECT * FROM potion_tokens WHERE hash=?', sha(String(req.body?.token||'')));
  if (!t||t.user_id!==req.user.id||t.claimed_at||t.expires_at<nowSql())
    return res.status(410).json({ error: 'The potion faded away.' });
  if (
    !run(
      'UPDATE potion_tokens SET claimed_at=? WHERE hash=? AND claimed_at IS NULL',
      nowSql(),
      t.hash,
    ).changes
  )
    return res.status(410).json({ error: 'The potion faded away.' });
  run(
    'UPDATE users SET ai_bonus=COALESCE(ai_bonus,0)+1, potion_claimed_at=? WHERE id=?',
    nowSql(),
    req.user.id,
  );
  res.json({ bonus: get('SELECT ai_bonus FROM users WHERE id=?', req.user.id).ai_bonus });
});
