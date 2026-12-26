import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { db, prep } from './db.js';
import { requireUser, authEvents } from './auth.js';
import { grant } from './premium.js';
import { appUrl } from './mail.js';
import { canOpenPremium } from './store.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);

for (const col of ['ref_code TEXT', 'referred_by INTEGER', 'ref_rewarded INTEGER DEFAULT 0']) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}
db.exec(
  'CREATE UNIQUE INDEX IF NOT EXISTS users_ref_code ON users(ref_code) WHERE ref_code IS NOT NULL; CREATE INDEX IF NOT EXISTS users_referred_by ON users(referred_by);',
);

const REF_DAYS=7,
  REF_CAP=8;

authEvents.on('registered', (userId, body) => {
  const code=String(body?.ref||'')
    .trim()
    .toUpperCase()
    .slice(0, 12);
  const by=code&&get('SELECT id FROM users WHERE ref_code=?', code);
  if (by&&by.id!==userId) run('UPDATE users SET referred_by=? WHERE id=?', by.id, userId);
});

authEvents.on('verified', (userId) => {
  const u=get('SELECT id, referred_by FROM users WHERE id=?', userId);
  if (!u?.referred_by) return;
  const rewarded=run(
    'UPDATE users SET ref_rewarded=1 WHERE id=? AND COALESCE(ref_rewarded,0)=0',
    userId,
  ).changes;
  if (!rewarded) return;
  grant(userId, REF_DAYS);
  const n=get(
    'SELECT COUNT(*) n FROM users WHERE referred_by=? AND ref_rewarded=1',
    u.referred_by,
  ).n;
  if (n<=REF_CAP&&get('SELECT 1 FROM users WHERE id=?', u.referred_by))
    grant(u.referred_by, REF_DAYS);
});

function refCode(user) {
  if (user.ref_code) return user.ref_code;
  for (;;) {
    const code=randomBytes(4).toString('hex').toUpperCase();
    if (get('SELECT 1 FROM users WHERE ref_code=?', code)) continue;
    run('UPDATE users SET ref_code=? WHERE id=?', code, user.id);
    return code;
  }
}

export const growth=Router();

growth.get('/referral', requireUser, (req, res) => {
  const n=get(
    'SELECT COUNT(*) joined, COALESCE(SUM(ref_rewarded),0) confirmed FROM users WHERE referred_by=?',
    req.user.id,
  );
  res.json({
    url: `${appUrl()}/?ref=${refCode(req.user)}`,
    days: REF_DAYS,
    cap: REF_CAP,
    joined: n.joined,
    confirmed: n.confirmed,
    earned: Math.min(n.confirmed, REF_CAP)*REF_DAYS,
  });
});

growth.get('/readiness', requireUser, (req, res) => {
  const today=new Date().toISOString().slice(0, 10);
  const rows=all(
    `SELECT pt.id, pt.name, pt.summary, t.name topic, t.slug topic_slug, COUNT(q.id) total,
      COALESCE(SUM(p.status IN ('solved_independent','solved_hints','mastered') OR p.imported_accepted=1),0) solved,
      COALESCE(SUM(p.status IN ('solved_independent','mastered')),0) alone,
      COALESCE(SUM((p.status IN ('solved_independent','solved_hints','mastered') OR p.imported_accepted=1) AND p.revision_due<=?),0) due
    FROM content.patterns pt JOIN questions q ON q.pattern_id=pt.id AND q.status='published' LEFT JOIN topics t ON t.slug=pt.topic
    LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=? GROUP BY pt.id`,
    today,
    req.user.id,
  );
  const drills=new Map(
    all(
      "SELECT pattern_id, COUNT(*) n, SUM(verdict='spot_on') spot FROM drill_answers WHERE user_id=? GROUP BY pattern_id",
      req.user.id,
    ).map((d) => [d.pattern_id, d]),
  );
  const patterns=rows.map((r) => {
    const target=Math.min(3, r.total),
      d=drills.get(r.id);
    const coverage=Math.min(1, r.solved/target);
    const memory=r.solved ? 1-r.due/r.solved : 0;
    const score=Math.round(100*(0.75*coverage+0.25*coverage*memory));
    return {
      id: r.id,
      name: r.name,
      summary: r.summary,
      topic: r.topic,
      topic_slug: r.topic_slug,
      solved: r.solved,
      alone: r.alone,
      target,
      due: r.due,
      drilled: d?.n||0,
      spotted: d?.spot||0,
      score,
      level: score>=80 ? 'strong' : score>=40 ? 'building' : r.solved ? 'weak' : 'untouched',
    };
  });
  const score=patterns.length
    ? Math.round(patterns.reduce((s, p) => s+p.score, 0)/patterns.length)
    : 0;
  const gaps=[...patterns].sort((a, b) => a.score-b.score||b.target-a.target);
  const next=[];
  for (const g of gaps) {
    if (next.length===5||g.score>=80) break;
    const q=get(
      `SELECT q.id, q.title, q.difficulty, (SELECT title FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY v.id LIMIT 1) scenario
      FROM questions q LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=?
      WHERE q.pattern_id=? AND q.status='published' AND q.premium=0 AND (p.status IS NULL OR p.status NOT IN ('solved_independent','solved_hints','mastered')) AND COALESCE(p.imported_accepted,0)=0
      ORDER BY CASE q.difficulty WHEN 'Easy' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END, q.id LIMIT 1`,
      req.user.id,
      g.id,
    );
    if (q)
      next.push({
        id: q.id,
        title: q.scenario||q.title,
        difficulty: q.difficulty,
        pattern: g.name,
      });
  }
  res.json({
    score,
    patterns,
    next,
    counts: {
      strong: patterns.filter((p) => p.level==='strong').length,
      building: patterns.filter((p) => p.level==='building').length,
      weak: patterns.filter((p) => p.level==='weak').length,
      untouched: patterns.filter((p) => p.level==='untouched').length,
    },
  });
});

growth.get('/next', requireUser, (req, res) => {
  const uid=req.user.id,
    today=new Date().toISOString().slice(0, 10);
  const solvedSql=
    "(p.status IN ('solved_independent','solved_hints','mastered') OR p.imported_accepted=1)";
  const rows=all(
    `SELECT q.id, q.title, q.difficulty, q.premium, q.pattern_id, t.name topic, t.slug topic_slug, p.status, p.revision_due, p.imported_accepted,
      (SELECT v.title FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY v.id LIMIT 1) scenario
    FROM questions q LEFT JOIN topics t ON t.id=q.topic_id LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=?
    WHERE q.status='published'`,
    uid,
  );
  const per=new Map();
  for (const r of rows) {
    const s=per.get(r.pattern_id)||{ total: 0, solved: 0 };
    s.total++;
    if (
      ['solved_independent', 'solved_hints', 'mastered'].includes(r.status)||
      r.imported_accepted
    )
      s.solved++;
    per.set(r.pattern_id, s);
  }
  const solvedCount=rows.filter((r) =>
    ['solved_independent', 'solved_hints', 'mastered'].includes(r.status),
  ).length;
  const level=solvedCount<15 ? 'Easy' : solvedCount<60 ? 'Medium' : 'Hard';
  const rank={ Easy: 0, Medium: 1, Hard: 2 };
  const picks=[];
  for (const r of rows) {
    if (r.premium&&!canOpenPremium(req.user, r.id)) continue;
    const solved=
      ['solved_independent', 'solved_hints', 'mastered'].includes(r.status)||r.imported_accepted;
    const s=per.get(r.pattern_id)||{ total: 1, solved: 0 };
    let score, reason;
    if (solved&&r.revision_due&&r.revision_due<=today) {
      score=0;
      reason='Due for review today';
    } else if (solved) continue;
    else if (r.status==='attempted'||r.status==='viewed_solution') {
      score=1;
      reason='You started this one';
    } else if (s.solved>0&&s.solved<Math.min(3, s.total)) {
      score=2;
      reason=`Weak area: ${s.solved} of ${Math.min(3, s.total)} solved`;
    } else if (!s.solved) {
      score=3;
      reason='A pattern you have not tried';
    } else {
      score=4;
      reason='Keeps a strong area sharp';
    }
    const gap=Math.abs(rank[r.difficulty]-rank[level]);
    if (score>=2&&gap===0&&score!==4) reason+=' · your level';
    picks.push({
      id: r.id,
      title: r.scenario||r.title,
      difficulty: r.difficulty,
      topic: r.topic,
      topic_slug: r.topic_slug,
      reason,
      score: score*10+gap*3+(r.id%7)/10,
    });
  }
  picks.sort((a, b) => a.score-b.score);
  res.json({ level, items: picks.slice(0, 40).map(({ score, ...p }) => p), solved: solvedCount });
});
