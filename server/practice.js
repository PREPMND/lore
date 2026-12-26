import { Router } from 'express';
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { db, parse, prep } from './db.js';
import { requireUser, requireAdmin, isMember } from './auth.js';
import { owns } from './store.js';
import { findCosmetic, lockReason } from './cosmetics.js';
import { watermark } from './guard.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const J=JSON.stringify;
const iso=(ms=Date.now()) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const addDays=(n) => new Date(Date.now()+n*864e5).toISOString().slice(0, 10);

db.exec(`
CREATE TABLE IF NOT EXISTS content.mock_sets (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', minutes INTEGER NOT NULL DEFAULT 60,
  question_ids TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'draft', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS mock_attempts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, set_id INTEGER NOT NULL,
  started_at TEXT NOT NULL, ends_at TEXT NOT NULL, submitted_at TEXT, answers TEXT NOT NULL DEFAULT '{}', review TEXT NOT NULL DEFAULT '{}'
);`);

for (const col of ['question_ids TEXT', 'title TEXT', 'minutes INTEGER', 'plain_ids TEXT']) {
  try {
    db.exec(`ALTER TABLE mock_attempts ADD COLUMN ${col}`);
  } catch {}
}
for (const col of ['avatar TEXT', 'avatar_deco TEXT']) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}
const UPLOADS=process.env.UPLOADS_DIR||'uploads';

const premiumOnly=(req, res, next) =>
  isMember(req.user)
    ? next()
    : res.status(402).json({ error: 'This is part of Premium.', premium: true });
const ended=(a) => !!a.submitted_at||a.ends_at<=iso();

function scenarioOf(qid, n, plain=false) {
  const imported=get('SELECT origin FROM questions WHERE id=?', qid)?.origin==='imported';
  const v=
    plain&&!imported
      ? null
      : parse(
          get(
            "SELECT * FROM variants WHERE question_id=? AND status='published' ORDER BY id LIMIT 1",
            qid,
          ),
        );
  const q=parse(
    get(
      'SELECT id, statement, io_desc, examples, constraints, premium, origin FROM questions WHERE id=?',
      qid,
    ),
  );
  if (!q) return null;
  if (imported)
    Object.assign(q, {
      statement: 'This problem has no scenario yet. Skip it and continue.',
      io_desc: '',
      examples: [],
      constraints: '',
    });
  return v
    ? {
        question_id: qid,
        title: v.title,
        scenario: v.scenario,
        statement: v.statement,
        io_desc: v.io_desc,
        examples: v.examples,
        constraints: v.constraints,
        premium: q.premium,
      }
    : {
        question_id: qid,
        title: `Problem ${n+1}`,
        scenario: '',
        statement: q.statement,
        io_desc: q.io_desc,
        examples: q.examples,
        constraints: q.constraints,
        premium: q.premium,
      };
}

const idsOf=(a) =>
  (a.set_id
    ? JSON.parse(
        get('SELECT question_ids FROM mock_sets WHERE id=?', a.set_id)?.question_ids||'[]',
      )
    : JSON.parse(a.question_ids||'[]')
  ).map(Number);
function attemptView(a) {
  const set=a.set_id
    ? get('SELECT id, title, minutes FROM mock_sets WHERE id=?', a.set_id)
    : { id: 0, title: a.title, minutes: a.minutes };
  const ids=idsOf(a),
    plain=new Set(JSON.parse(a.plain_ids||'[]'));
  const done=ended(a);
  const problems=ids
    .map((qid, i) => {
      const s=scenarioOf(qid, i, plain.has(qid));
      if (s?.premium) {
        s.scenario=watermark(s.scenario, a.user_id);
        s.statement=watermark(s.statement, a.user_id);
      }
      if (!s||!done) return s;
      const q=get(
        'SELECT title, source, source_id, difficulty, tags FROM questions WHERE id=?',
        qid,
      );
      return { ...s, canonical: q };
    })
    .filter(Boolean);
  return {
    id: a.id,
    set: { id: set?.id, title: set?.title, minutes: set?.minutes },
    started_at: a.started_at,
    ends_at: a.ends_at,
    submitted_at: a.submitted_at,
    done,
    now: iso(),
    answers: JSON.parse(a.answers),
    review: JSON.parse(a.review),
    problems,
  };
}
const ownAttempt=(req, res) => {
  const a=get(
    'SELECT * FROM mock_attempts WHERE id=? AND user_id=?',
    +req.params.aid,
    req.user.id,
  );
  if (!a) res.status(404).json({ error: 'Attempt not found.' });
  return a;
};

export const practice=Router();

practice.get('/mocks', requireUser, (req, res) =>
  res.json({
    premium: isMember(req.user),
    sets: all(
      "SELECT id, title, description, minutes, question_ids FROM mock_sets WHERE status='published' ORDER BY id DESC",
    ).map((s) => {
      const last=get(
        'SELECT id, submitted_at, ends_at, review FROM mock_attempts WHERE user_id=? AND set_id=? ORDER BY id DESC LIMIT 1',
        req.user.id,
        s.id,
      );
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        minutes: s.minutes,
        problems: JSON.parse(s.question_ids).length,
        last: last ? { id: last.id, done: ended(last) } : null,
      };
    }),
  }),
);
practice.post('/mocks/:id/start', requireUser, premiumOnly, (req, res) => {
  const set=get("SELECT * FROM mock_sets WHERE id=? AND status='published'",+req.params.id);
  if (!set) return res.status(404).json({ error: 'Mock not found.' });
  const open=get(
    'SELECT * FROM mock_attempts WHERE user_id=? AND set_id=? AND submitted_at IS NULL AND ends_at > ?',
    req.user.id,
    set.id,
    iso(),
  );
  if (open) return res.json({ id: open.id });
  const r=run(
    'INSERT INTO mock_attempts (user_id, set_id, started_at, ends_at) VALUES (?,?,?,?)',
    req.user.id,
    set.id,
    iso(),
    iso(Date.now()+set.minutes*60e3),
  );
  res.json({ id: Number(r.lastInsertRowid) });
});

practice.post('/mocks/custom', requireUser, premiumOnly, (req, res) => {
  const count=Math.min(Math.max(parseInt(req.body?.count)||2, 1), 4);
  const minutes=[30, 45, 60, 90].includes(+req.body?.minutes) ?+req.body.minutes : 45;
  const topic=req.body?.topic
    ? get('SELECT id, name FROM topics WHERE slug=? AND archived=0', String(req.body.topic))
    : null;
  if (req.body?.topic&&!topic) return res.status(404).json({ error: 'Region not found.' });

  const wantScen=Math.min(Math.max(parseInt(req.body?.scenarios??count), 0), count);
  const where=`q.status='published' ${topic ? 'AND q.topic_id=?' : ''} ${isMember(req.user) ? '' : 'AND q.premium=0'}`,
    args=topic ? [topic.id] : [];
  const scen=wantScen
    ? all(
        `SELECT q.id FROM questions q WHERE ${where} AND EXISTS (SELECT 1 FROM variants v WHERE v.question_id=q.id AND v.status='published') ORDER BY random() LIMIT ?`,
        ...args,
        wantScen,
      ).map((r) => r.id)
    : [];
  const rest=all(
    `SELECT q.id FROM questions q WHERE ${where} ${scen.length ? `AND q.id NOT IN (${scen.join(',')})` : ''} ORDER BY random() LIMIT ?`,
    ...args,
    count-scen.length,
  ).map((r) => r.id);
  const pool=[...scen, ...rest].sort(() => Math.random()-0.5).map((id) => ({ id }));
  if (!pool.length)
    return res.status(404).json({ error: 'No problems to draw from in that region yet.' });
  const title=`${topic ? topic.name : 'Surprise mix'} · ${pool.length} problem${pool.length===1 ? '' : 's'}`;
  const r=run(
    'INSERT INTO mock_attempts (user_id, set_id, started_at, ends_at, question_ids, title, minutes, plain_ids) VALUES (?,0,?,?,?,?,?,?)',
    req.user.id,
    iso(),
    iso(Date.now()+minutes*60e3),
    J(pool.map((p) => p.id)),
    title,
    minutes,
    J(rest),
  );
  res.json({ id: Number(r.lastInsertRowid) });
});
practice.get('/mocks/attempt/:aid', requireUser, (req, res) => {
  const a=ownAttempt(req, res);
  if (a) res.json(attemptView(a));
});
practice.post('/mocks/attempt/:aid/save', requireUser, (req, res) => {
  const a=ownAttempt(req, res);
  if (!a) return;
  if (ended(a)&&a.ends_at<iso(Date.now()-30e3))
    return res.status(409).json({ error: 'Time is up for this mock.' });
  const ids=new Set(idsOf(a));
  const answers={};
  for (const [k, v] of Object.entries(req.body?.answers||{}))
    if (ids.has(+k)) answers[+k]=String(v??'').slice(0, 50000);
  run('UPDATE mock_attempts SET answers=? WHERE id=?', J(answers), a.id);
  res.json({ ok: true });
});
practice.post('/mocks/attempt/:aid/submit', requireUser, (req, res) => {
  const a=ownAttempt(req, res);
  if (!a) return;
  if (!a.submitted_at) run('UPDATE mock_attempts SET submitted_at=? WHERE id=?', iso(), a.id);
  res.json(attemptView(get('SELECT * FROM mock_attempts WHERE id=?', a.id)));
});

practice.post('/mocks/attempt/:aid/review', requireUser, (req, res) => {
  const a=ownAttempt(req, res);
  if (!a) return;
  if (!ended(a)) return res.status(409).json({ error: 'Finish the mock first.' });
  const ids=idsOf(a);
  const review={},
    weak=[];
  for (const qid of ids) {
    const r=req.body?.review?.[qid];
    if (!r) continue;
    const s=(v) => Math.min(Math.max(parseInt(v)||1, 1), 3);
    review[qid]={ approach: s(r.approach), complexity: s(r.complexity), edge: s(r.edge) };
    if (review[qid].approach+review[qid].complexity+review[qid].edge<=6) weak.push(qid);
  }
  run('UPDATE mock_attempts SET review=? WHERE id=?', J(review), a.id);
  for (const qid of weak) {
    run(
      'INSERT INTO progress (user_id,question_id) VALUES (?,?) ON CONFLICT DO NOTHING',
      req.user.id,
      qid,
    );
    run(
      'UPDATE progress SET revision_due=? WHERE user_id=? AND question_id=?',
      addDays(1),
      req.user.id,
      qid,
    );
  }
  res.json({ ok: true, revision: weak.length });
});

practice.get('/sheets', requireUser, premiumOnly, (req, res) => {
  const slugs=String(req.query.topics||'')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);
  const topics=slugs.length
    ? all(
        `SELECT id, slug, name FROM topics WHERE slug IN (${slugs.map(() => '?').join(',')}) ORDER BY ord`,
        ...slugs,
      )
    : [];
  res.json({
    name: req.user.name,
    topics: topics.map((t) => ({
      ...t,
      questions: all(
        `SELECT q.id, q.title, q.difficulty, q.tags, p.status, p.notes, p.revision_due,
          (SELECT GROUP_CONCAT(outcome, ',') FROM (SELECT outcome FROM revision_attempts ra WHERE ra.user_id=p.user_id AND ra.question_id=q.id ORDER BY ra.at DESC LIMIT 5)) recent
        FROM questions q JOIN progress p ON p.question_id=q.id AND p.user_id=? WHERE q.topic_id=? AND q.status='published' AND p.status IS NOT NULL ORDER BY q.title`,
        req.user.id,
        t.id,
      ).map((r) => ({
        ...r,
        tags: JSON.parse(r.tags||'[]'),
        notes: r.notes ? JSON.parse(r.notes) : null,
        recent: r.recent ? r.recent.split(',') : [],
      })),
    })),
  });
});

export const AVATARS={
  free: ['fox', 'owl', 'cat', 'crane', 'snowman', 'lucky-cat'],
  premium: ['ghost', 'pumpkin', 'cauldron', 'grimoire', 'wizard-owl', 'moon'],
};
export const DECOS={
  free: ['laurel'],
  premium: [
    'dragon',
    'pumpkin-vine',
    'sakura-wreath',
    'frost',
    'rune-ring',
    'crown',
    'phoenix',
    'storm-dragon',
    'galaxy',
    'koi',
    'kitsune',
  ],
};
const OWN_PICTURE=/^img:\/uploads\/av-[0-9]+-[0-9a-f]{8}\.(png|jpg|webp)$/;
practice.put('/avatar', requireUser, (req, res) => {
  const b=req.body||{},
    out={};
  const check=(id, type) => {
    const c=findCosmetic(id);
    if (!c||c.type!==type) return [400, 'Unknown cosmetic.'];
    const lock=lockReason(req.user, c);
    return lock
      ? [
          lock==='unknown' ? 400 : 402,
          lock==='premium'
            ? 'Unlock this in the store, or with Premium.'
            : 'Earn this through its achievement first.',
        ]
      : null;
  };
  if ('avatar' in b) {
    const a=b.avatar===null ? null : String(b.avatar||'');

    const own=a&&OWN_PICTURE.test(a)&&a.includes(`/av-${req.user.id}-`);
    const bad=a&&!own ? check(a, 'avatar') : null;
    if (a&&!own&&/^img:/.test(a)) return res.status(400).json({ error: 'Unknown avatar.' });
    if (bad)
      return res
        .status(bad[0])
        .json({ error: bad[1], premium: bad[0]===402, item: `avatar:${a}` });
    run('UPDATE users SET avatar=? WHERE id=?', a, req.user.id);
    out.avatar=a;
  }
  if ('deco' in b) {
    const d=b.deco===null ? null : String(b.deco||'');
    const bad=d ? check(d, 'decoration') : null;
    if (bad)
      return res.status(bad[0]).json({ error: bad[1], premium: bad[0]===402, item: `deco:${d}` });
    run('UPDATE users SET avatar_deco=? WHERE id=?', d, req.user.id);
    out.avatar_deco=d;
  }
  res.json(out);
});

practice.post('/avatar/upload', requireUser, (req, res) => {
  const m=/^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(req.body?.dataUrl||'');
  if (!m) return res.status(400).json({ error: 'Upload a PNG, JPEG or WebP image.' });
  const buf=Buffer.from(m[2], 'base64');
  if (buf.length>1024*1024)
    return res.status(413).json({ error: 'Pictures must be under 1 MB.' });
  const name=`av-${req.user.id}-${randomBytes(4).toString('hex')}.${m[1].replace('jpeg', 'jpg')}`;
  writeFileSync(`${UPLOADS}/${name}`, buf);
  const avatar=`img:/uploads/${name}`;
  run('UPDATE users SET avatar=? WHERE id=?', avatar, req.user.id);
  res.json({ avatar });
});

export const practiceAdmin=Router();
practiceAdmin.use((req, res, next) => requireAdmin(req, res, next));
practiceAdmin.get('/mocks', (req, res) =>
  res.json({
    sets: all('SELECT * FROM mock_sets ORDER BY id DESC').map((s) => parse(s, ['question_ids'])),
    questions: all(
      "SELECT q.id, q.title, q.difficulty, (SELECT COUNT(*) FROM variants v WHERE v.question_id=q.id AND v.status='published') variants FROM questions q WHERE q.status='published' ORDER BY q.title",
    ),
  }),
);
function mockBody(b) {
  const title=String(b.title??'')
    .trim()
    .slice(0, 80);
  if (title.length<3) return { error: 'Give the mock a title.' };
  const minutes=Math.min(Math.max(parseInt(b.minutes)||60, 10), 240);
  const ids=[...new Set((Array.isArray(b.question_ids) ? b.question_ids : []).map(Number))]
    .filter((id) => get("SELECT 1 FROM questions WHERE id=? AND status='published'", id))
    .slice(0, 6);
  if (ids.length<1) return { error: 'Pick at least one question.' };
  return {
    title,
    description: String(b.description??'')
      .trim()
      .slice(0, 400),
    minutes,
    question_ids: J(ids),
    status: b.status==='published' ? 'published' : 'draft',
  };
}
practiceAdmin.post('/mocks', (req, res) => {
  const d=mockBody(req.body||{});
  if (d.error) return res.status(400).json(d);
  const r=run(
    'INSERT INTO mock_sets (title, description, minutes, question_ids, status) VALUES (?,?,?,?,?)',
    d.title,
    d.description,
    d.minutes,
    d.question_ids,
    d.status,
  );
  res.json({ id: Number(r.lastInsertRowid) });
});
practiceAdmin.put('/mocks/:id', (req, res) => {
  const d=mockBody(req.body||{});
  if (d.error) return res.status(400).json(d);
  if (
    !run(
      'UPDATE mock_sets SET title=?, description=?, minutes=?, question_ids=?, status=? WHERE id=?',
      d.title,
      d.description,
      d.minutes,
      d.question_ids,
      d.status,
      +req.params.id,
    ).changes
  )
    return res.status(404).json({ error: 'Mock not found.' });
  res.json({ ok: true });
});
