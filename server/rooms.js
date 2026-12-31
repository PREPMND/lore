import { Router } from 'express';
import { db, prep } from './db.js';
import { requireUser } from './auth.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const now=() => Math.floor(Date.now()/1000);

db.exec(`CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id INTEGER, cap INTEGER NOT NULL DEFAULT 4, status TEXT NOT NULL DEFAULT 'open', slot_id INTEGER,
  q_a INTEGER, q_b INTEGER, started_at INTEGER, swap_at INTEGER, ended_at INTEGER, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS room_members (
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member', joined INTEGER NOT NULL DEFAULT 0, seen_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (room_id, user_id)
);
CREATE TABLE IF NOT EXISTS room_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT, room_id INTEGER NOT NULL, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS room_signals_to ON room_signals(room_id, to_id, id);
CREATE TABLE IF NOT EXISTS mock_slots (
  id INTEGER PRIMARY KEY, start_at INTEGER NOT NULL, host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, guest_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  level TEXT NOT NULL DEFAULT 'Medium', lang TEXT NOT NULL DEFAULT 'Any', note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', room_id INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mock_slots_open ON mock_slots(status, start_at);
CREATE TABLE IF NOT EXISTS mock_standby (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, until INTEGER NOT NULL, level TEXT NOT NULL DEFAULT 'Medium');
CREATE TABLE IF NOT EXISTS mock_record (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, shows INTEGER NOT NULL DEFAULT 0, no_shows INTEGER NOT NULL DEFAULT 0, late_cancels INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS room_feedback (
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  solving INTEGER NOT NULL, talking INTEGER NOT NULL, code INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, PRIMARY KEY (room_id, from_id)
);
CREATE TABLE IF NOT EXISTS turn_usage (month TEXT NOT NULL, user_id INTEGER NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (month, user_id, day));`);

const HALF=40*60;
const LIVE=30;
const LEVELS=['Easy', 'Medium', 'Hard'];
const LANGS=['Any', 'Python', 'Java', 'C++', 'JavaScript', 'TypeScript', 'Go', 'C#'];
const clean=(s, n) =>
  String(s??'')
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim()
    .slice(0, n);
const record=(uid, col) =>
  run(
    `INSERT INTO mock_record (user_id, ${col}) VALUES (?,1) ON CONFLICT(user_id) DO UPDATE SET ${col}=${col}+1`,
    uid,
  );
export const reliability=(uid) => {
  const r=get('SELECT * FROM mock_record WHERE user_id=?', uid)||{
    shows: 0,
    no_shows: 0,
    late_cancels: 0,
  };
  const missed=r.no_shows+r.late_cancels;
  return {
    score: Math.round((100*(r.shows+1))/(r.shows+missed+1)),
    shows: r.shows,
    missed,
  };
};
const person=(uid) => {
  const u=get('SELECT id, name, avatar FROM users WHERE id=?', uid);
  return u ? { ...u, reliability: reliability(uid).score } : null;
};
const verified=(req, res, next) =>
  req.user.email_verified
    ? next()
    : res
        .status(403)
        .json({ error: 'Confirm your email first. Calls are for confirmed accounts only.' });

const pickQuestion=(level, not=0) =>
  get(
    `SELECT q.id FROM questions q WHERE q.status='published' AND COALESCE(q.premium,0)=0 AND q.difficulty=? AND q.id<>?
    AND EXISTS (SELECT 1 FROM variants v WHERE v.question_id=q.id AND v.status='published') ORDER BY random() LIMIT 1`,
    level,
    not,
  )?.id||
  get(
    `SELECT q.id FROM questions q WHERE q.status='published' AND COALESCE(q.premium,0)=0 AND q.id<>?
    AND EXISTS (SELECT 1 FROM variants v WHERE v.question_id=q.id AND v.status='published') ORDER BY random() LIMIT 1`,
    not,
  )?.id||
  null;

const scenario=(qid) => {
  if (!qid) return null;
  const v=get(
    "SELECT v.*, q.difficulty FROM variants v JOIN questions q ON q.id=v.question_id WHERE v.question_id=? AND v.status='published' ORDER BY v.id LIMIT 1",
    qid,
  );
  if (!v) return null;
  return {
    question_id: qid,
    title: v.title,
    difficulty: v.difficulty,
    scenario: v.scenario,
    statement: v.statement,
    io_desc: v.io_desc,
    examples: JSON.parse(v.examples||'[]'),
    constraints: v.constraints,
  };
};

const kitFor=(qid) => {
  const q=get(
    'SELECT q.*, t.name topic FROM questions q LEFT JOIN topics t ON t.id=q.topic_id WHERE q.id=?',
    qid,
  );
  if (!q) return null;
  const v=get(
    "SELECT hints FROM variants WHERE question_id=? AND status='published' ORDER BY id LIMIT 1",
    qid,
  );
  const ours=q.origin!=='imported';
  return {
    title: q.title,
    source_url: q.source_url,
    difficulty: q.difficulty,
    topic: q.topic,
    hints: JSON.parse(v?.hints||'[]')
      .concat(ours ? JSON.parse(q.hints||'[]') : [])
      .slice(0, 5),
    approach: ours ? q.approach : '',
    time_c: q.time_c,
    space_c: q.space_c,
    followups: [
      'What is the time and space complexity, and can either improve?',
      'Which input breaks a naive version? Walk through it.',
      'How would this change if the input did not fit in memory?',
    ],
    rubric: [
      ['Problem solving', 'Clarifies, finds an approach, reasons about complexity'],
      ['Communication', 'Thinks aloud, takes hints well, explains trade-offs'],
      ['Code', 'Correct, readable, handles edge cases, tests by hand'],
    ],
  };
};

const phaseOf=(r, t=now()) => {
  if (r.kind!=='mock') return null;
  if (!r.started_at) return { half: 0, phase: 'waiting', ends_at: null };
  const swap=r.swap_at||r.started_at+HALF;
  const end=swap+HALF;
  if (r.ended_at||t>=end) return { half: 3, phase: 'feedback', ends_at: null };
  const half=t<swap ? 1 : 2;
  const from=half===1 ? r.started_at : swap;
  const into=t-from;
  const phase=into<5*60 ? 'intro' : into<35*60 ? 'solve' : 'wrap';
  const ends=from+(phase==='intro' ? 5*60 : phase==='solve' ? 35*60 : HALF);
  return { half, phase, ends_at: ends, swap_at: swap, end_at: end };
};
const interviewer=(r, ph) => {
  const m=all('SELECT user_id, role FROM room_members WHERE room_id=?', r.id);
  const a=m.find((x) => x.role==='a')?.user_id,
    b=m.find((x) => x.role==='b')?.user_id;
  return ph?.half===2 ? b : a;
};

function sweep() {
  const t=now();
  run('DELETE FROM room_signals WHERE at<?', t-120);
  run(
    "UPDATE rooms SET status='ended', ended_at=? WHERE kind='study' AND status<>'ended' AND NOT EXISTS (SELECT 1 FROM room_members m WHERE m.room_id=rooms.id AND m.seen_at>?) AND created_at<?",
    t,
    t-600,
    t-600,
  );
  run(
    "UPDATE rooms SET status='ended', ended_at=COALESCE(ended_at, ?) WHERE kind='mock' AND status<>'ended' AND COALESCE(swap_at, started_at+?)+?<?",
    t,
    HALF,
    HALF+1800,
    t,
  );
  run("UPDATE mock_slots SET status='expired' WHERE status='open' AND start_at<?", t-600);
  run('DELETE FROM mock_standby WHERE until<?', t);
}

export const rooms=Router();
rooms.use(requireUser);

rooms.get('/', (req, res) => {
  sweep();
  const t=now();
  const list=all(
    `SELECT r.id, r.title, r.cap, r.question_id, r.created_at, (SELECT COUNT(*) FROM room_members m WHERE m.room_id=r.id AND m.seen_at>?) live
    FROM rooms r WHERE r.kind='study' AND r.status<>'ended' ORDER BY live DESC, r.created_at DESC LIMIT 40`,
    t-LIVE,
  ).map((r) => ({
    ...r,
    question: r.question_id ? scenario(r.question_id)?.title||null : null,
    people: all(
      'SELECT u.id, u.name, u.avatar FROM room_members m JOIN users u ON u.id=m.user_id WHERE m.room_id=? AND m.seen_at>? LIMIT 6',
      r.id,
      t-LIVE,
    ),
  }));
  const uid=req.user.id;
  const mine=all(
    `SELECT s.*, hu.name host_name, gu.name guest_name FROM mock_slots s JOIN users hu ON hu.id=s.host_id LEFT JOIN users gu ON gu.id=s.guest_id
    LEFT JOIN rooms rm ON rm.id=s.room_id
    WHERE (s.host_id=? OR s.guest_id=?) AND s.status IN ('open','booked') AND s.start_at>? AND (rm.id IS NULL OR (rm.status<>'ended' AND rm.ended_at IS NULL)) ORDER BY s.start_at`,
    uid,
    uid,
    t-2*HALF-1800,
  );
  const open=all(
    `SELECT s.id, s.start_at, s.level, s.lang, s.note, s.host_id, u.name host_name, u.avatar host_avatar FROM mock_slots s JOIN users u ON u.id=s.host_id
    WHERE s.status='open' AND s.host_id<>? AND s.start_at>? ORDER BY s.start_at LIMIT 60`,
    uid,
    t+60,
  ).map((s) => ({ ...s, host_reliability: reliability(s.host_id).score }));
  const sb=get('SELECT until, level FROM mock_standby WHERE user_id=?', uid);
  res.json({
    rooms: list,
    slots: open,
    mine,
    standby: sb||null,
    me: { verified: !!req.user.email_verified, ...reliability(uid) },
  });
});

rooms.post('/', verified, (req, res) => {
  const title=clean(req.body?.title, 60)||'Study room';
  const cap=Math.min(6, Math.max(2,+req.body?.cap||4));
  const qid=
    req.body?.question_id==='random'
      ? pickQuestion(LEVELS.includes(req.body?.level) ? req.body.level : 'Medium')
      :+req.body?.question_id||null;
  if (qid&&!scenario(qid))
    return res.status(400).json({ error: 'That question has no scenario yet.' });
  const busy=get(
    "SELECT COUNT(*) n FROM rooms WHERE host_id=? AND kind='study' AND status<>'ended'",
    req.user.id,
  ).n;
  if (busy>=2) return res.status(429).json({ error: 'You already have two open rooms.' });
  const id=run(
    "INSERT INTO rooms (kind, title, host_id, question_id, cap, created_at) VALUES ('study',?,?,?,?,?)",
    title,
    req.user.id,
    qid,
    cap,
    now(),
  ).lastInsertRowid;
  res.json({ id: Number(id) });
});

const roomFor=(req, res) => {
  const r=get('SELECT * FROM rooms WHERE id=?',+req.params.id);
  if (!r) {
    res.status(404).json({ error: 'Room not found.' });
    return null;
  }
  return r;
};
const member=(rid, uid) =>
  get('SELECT * FROM room_members WHERE room_id=? AND user_id=?', rid, uid);

rooms.post('/:id/join', verified, (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  if (r.status==='ended') return res.status(410).json({ error: 'This room has ended.' });
  const uid=req.user.id,
    t=now();
  const m=member(r.id, uid);
  if (r.kind==='mock'&&!m)
    return res.status(403).json({ error: 'This mock is booked for two people.' });
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!m) {
      const live=get(
        'SELECT COUNT(*) n FROM room_members WHERE room_id=? AND seen_at>?',
        r.id,
        t-LIVE,
      ).n;
      if (live>=r.cap) {
        db.exec('ROLLBACK');
        return res.status(409).json({ error: 'This room is full.' });
      }
      run(
        'INSERT INTO room_members (room_id, user_id, joined, seen_at) VALUES (?,?,1,?)',
        r.id,
        uid,
        t,
      );
    } else {
      run('UPDATE room_members SET seen_at=? WHERE room_id=? AND user_id=?', t, r.id, uid);
      if (!m.joined) {
        run('UPDATE room_members SET joined=1 WHERE room_id=? AND user_id=?', r.id, uid);
        if (r.kind==='mock') record(uid, 'shows');
      }
    }
    if (r.kind==='mock'&&!r.started_at) {
      const both=get('SELECT COUNT(*) n FROM room_members WHERE room_id=? AND joined=1', r.id).n;
      if (both>=2) run("UPDATE rooms SET started_at=?, status='live' WHERE id=?", t, r.id);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  res.json({ ok: true });
});

const view=(r, uid) => {
  const t=now();
  const ph=phaseOf(r, t);
  const lead=r.kind==='mock' ? interviewer(r, ph) : null;
  const qid=r.kind==='mock' ? (ph?.half===2 ? r.q_b : r.q_a) : r.question_id;
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    status: r.status,
    cap: r.cap,
    host_id: r.host_id,
    now: t,
    phase: ph,
    interviewer_id: lead,
    you_lead: lead===uid,
    problem: scenario(qid),
    members: all(
      'SELECT u.id, u.name, u.avatar, m.role, m.seen_at FROM room_members m JOIN users u ON u.id=m.user_id WHERE m.room_id=? ORDER BY m.rowid',
      r.id,
    ).map((m) => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar,
      role: m.role,
      live: m.seen_at>t-LIVE,
      reliability: r.kind==='mock' ? reliability(m.id).score : undefined,
    })),
    feedback_done: !!get('SELECT 1 FROM room_feedback WHERE room_id=? AND from_id=?', r.id, uid),
  };
};

rooms.get('/:id', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  if (r.kind==='mock'&&!member(r.id, req.user.id))
    return res.status(403).json({ error: 'This mock is private.' });
  res.json(view(r, req.user.id));
});

rooms.get('/:id/poll', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const uid=req.user.id;
  if (!member(r.id, uid)) return res.status(403).json({ error: 'Join the room first.' });
  run('UPDATE room_members SET seen_at=? WHERE room_id=? AND user_id=?', now(), r.id, uid);
  const after=Math.max(0,+req.query.after||0);
  const signals=all(
    'SELECT id, from_id, kind, body FROM room_signals WHERE room_id=? AND to_id=? AND id>? ORDER BY id LIMIT 50',
    r.id,
    uid,
    after,
  );
  if (signals.length)
    run(
      'DELETE FROM room_signals WHERE room_id=? AND to_id=? AND id<=?',
      r.id,
      uid,
      signals[signals.length-1].id,
    );
  res.json({ room: view(r, uid), signals });
});

rooms.post('/:id/signal', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const uid=req.user.id,
    to=+req.body?.to,
    kind=String(req.body?.kind||'');
  const body=
    typeof req.body?.body==='string' ? req.body.body : JSON.stringify(req.body?.body??null);
  if (!['offer', 'answer', 'bye'].includes(kind)||body.length>24000)
    return res.status(400).json({ error: 'Bad signal.' });
  if (!member(r.id, uid)||!member(r.id, to)||to===uid)
    return res.status(403).json({ error: 'Not in this room.' });
  run(
    'INSERT INTO room_signals (room_id, from_id, to_id, kind, body, at) VALUES (?,?,?,?,?,?)',
    r.id,
    uid,
    to,
    kind,
    body,
    now(),
  );
  res.json({ ok: true });
});

rooms.post('/:id/leave', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const uid=req.user.id;
  if (r.kind==='study') run('DELETE FROM room_members WHERE room_id=? AND user_id=?', r.id, uid);
  else run('UPDATE room_members SET seen_at=0 WHERE room_id=? AND user_id=?', r.id, uid);
  for (const m of all('SELECT user_id FROM room_members WHERE room_id=? AND user_id<>?', r.id, uid))
    run(
      "INSERT INTO room_signals (room_id, from_id, to_id, kind, body, at) VALUES (?,?,?,'bye','null',?)",
      r.id,
      uid,
      m.user_id,
      now(),
    );
  if (r.kind==='study'&&r.host_id===uid&&req.body?.close)
    run("UPDATE rooms SET status='ended', ended_at=? WHERE id=?", now(), r.id);
  res.json({ ok: true });
});

rooms.post('/:id/swap', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const ph=phaseOf(r);
  if (r.kind!=='mock'||ph?.half!==1||interviewer(r, ph)!==req.user.id)
    return res.status(400).json({ error: 'Only the interviewer can swap, during the first half.' });
  run('UPDATE rooms SET swap_at=? WHERE id=?', now(), r.id);
  res.json({ ok: true });
});

rooms.post('/:id/finish', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  if (r.kind!=='mock'||!member(r.id, req.user.id)||!r.started_at)
    return res.status(400).json({ error: 'Nothing to finish.' });
  run('UPDATE rooms SET ended_at=? WHERE id=? AND ended_at IS NULL', now(), r.id);
  res.json({ ok: true });
});

rooms.get('/:id/kit', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const ph=phaseOf(r);
  if (r.kind!=='mock'||!ph||ph.half<1||ph.half>2||interviewer(r, ph)!==req.user.id)
    return res.status(403).json({ error: 'The kit is only for the current interviewer.' });
  res.json(kitFor(ph.half===2 ? r.q_b : r.q_a));
});

rooms.post('/:id/feedback', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const uid=req.user.id;
  const other=get(
    'SELECT user_id FROM room_members WHERE room_id=? AND user_id<>? AND joined=1',
    r.id,
    uid,
  )?.user_id;
  if (r.kind!=='mock'||!member(r.id, uid)||!other||!r.started_at)
    return res.status(400).json({ error: 'No one to give feedback to.' });
  const score=(k) => Math.min(4, Math.max(1, Math.round(+req.body?.[k]||0)));
  if (!['solving', 'talking', 'code'].every((k) =>+req.body?.[k]>=1))
    return res.status(400).json({ error: 'Rate all three areas.' });
  run(
    'INSERT OR REPLACE INTO room_feedback (room_id, from_id, to_id, solving, talking, code, note, at) VALUES (?,?,?,?,?,?,?,?)',
    r.id,
    uid,
    other,
    score('solving'),
    score('talking'),
    score('code'),
    clean(req.body?.note, 800),
    now(),
  );
  res.json({ ok: true });
});

rooms.get('/feedback/mine', (req, res) => {
  res.json({
    received: all(
      `SELECT f.solving, f.talking, f.code, f.note, f.at, r.title FROM room_feedback f JOIN rooms r ON r.id=f.room_id
      WHERE f.to_id=? ORDER BY f.at DESC LIMIT 30`,
      req.user.id,
    ),
    ...reliability(req.user.id),
  });
});

const clash=(uid, start) =>
  !!get(
    "SELECT 1 FROM mock_slots WHERE (host_id=? OR guest_id=?) AND status IN ('open','booked') AND ABS(start_at-?)<?",
    uid,
    uid,
    start,
    2*HALF,
  );

rooms.post('/slots', verified, (req, res) => {
  const uid=req.user.id,
    t=now();
  const start=Math.floor(+req.body?.start_at||0);
  if (!(start>=t+10*60&&start<=t+14*86400))
    return res.status(400).json({ error: 'Pick a time from 10 minutes to 14 days ahead.' });
  const level=LEVELS.includes(req.body?.level) ? req.body.level : 'Medium';
  const lang=LANGS.includes(req.body?.lang) ? req.body.lang : 'Any';
  const mine=get(
    "SELECT COUNT(*) n FROM mock_slots WHERE host_id=? AND status='open' AND start_at>?",
    uid,
    t,
  ).n;
  if (mine>=5) return res.status(429).json({ error: 'You already have five open slots.' });
  if (clash(uid, start))
    return res.status(409).json({ error: 'You have another mock around that time.' });
  const id=run(
    'INSERT INTO mock_slots (start_at, host_id, level, lang, note, created_at) VALUES (?,?,?,?,?,?)',
    start,
    uid,
    level,
    lang,
    clean(req.body?.note, 120),
    t,
  ).lastInsertRowid;
  res.json({ id: Number(id) });
});

const openRoom=(slot, guest) => {
  const qa=pickQuestion(slot.level);
  const qb=pickQuestion(slot.level, qa||0);
  const rid=Number(
    run(
      "INSERT INTO rooms (kind, title, host_id, cap, slot_id, q_a, q_b, created_at) VALUES ('mock',?,?,2,?,?,?,?)",
      `Mock interview · ${slot.level}`,
      slot.host_id,
      slot.id,
      qa,
      qb,
      now(),
    ).lastInsertRowid,
  );
  run("INSERT INTO room_members (room_id, user_id, role) VALUES (?,?,'a')", rid, slot.host_id);
  run("INSERT INTO room_members (room_id, user_id, role) VALUES (?,?,'b')", rid, guest);
  run('UPDATE mock_slots SET room_id=? WHERE id=?', rid, slot.id);
  return rid;
};

export function claimSlot(id, uid) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const s=get('SELECT * FROM mock_slots WHERE id=?', id);
    if (!s||s.status!=='open'||s.guest_id||s.start_at<now()) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'Someone else just booked this slot.' };
    }
    if (s.host_id===uid) {
      db.exec('ROLLBACK');
      return { status: 400, error: 'That is your own slot.' };
    }
    if (clash(uid, s.start_at)) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'You have another mock around that time.' };
    }
    const ok=run(
      "UPDATE mock_slots SET guest_id=?, status='booked' WHERE id=? AND status='open' AND guest_id IS NULL",
      uid,
      id,
    ).changes;
    if (!ok) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'Someone else just booked this slot.' };
    }
    const rid=openRoom(s, uid);
    db.exec('COMMIT');
    return { status: 200, room_id: rid };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

rooms.post('/slots/:id/claim', verified, (req, res) => {
  const r=claimSlot(+req.params.id, req.user.id);
  res.status(r.status).json(r.error ? { error: r.error } : { room_id: r.room_id });
});

rooms.delete('/slots/:id', (req, res) => {
  const uid=req.user.id;
  const s=get(
    "SELECT * FROM mock_slots WHERE id=? AND (host_id=? OR guest_id=?) AND status IN ('open','booked')",
    +req.params.id,
    uid,
    uid,
  );
  if (!s) return res.status(404).json({ error: 'Slot not found.' });
  const room=s.room_id
    ? get('SELECT started_at, ended_at FROM rooms WHERE id=?', s.room_id)
    : null;
  if (room?.started_at)
    return res
      .status(409)
      .json({ error: 'This mock has already started. Leave the room or end it from inside.' });
  const late=s.status==='booked'&&s.start_at-now()<2*3600;
  if (late) record(uid, 'late_cancels');
  if (s.status==='booked') {
    if (s.room_id) run("UPDATE rooms SET status='ended', ended_at=? WHERE id=?", now(), s.room_id);
    if (s.host_id===uid) run("UPDATE mock_slots SET status='cancelled' WHERE id=?", s.id);
    else
      run(
        "UPDATE mock_slots SET status=CASE WHEN start_at>? THEN 'open' ELSE 'cancelled' END, guest_id=NULL, room_id=NULL WHERE id=?",
        now()+10*60,
        s.id,
      );
  } else run("UPDATE mock_slots SET status='cancelled' WHERE id=?", s.id);
  res.json({ ok: true, counted: late });
});

rooms.put('/standby', verified, (req, res) => {
  const hours=Math.min(6, Math.max(0,+req.body?.hours||0));
  if (!hours) {
    run('DELETE FROM mock_standby WHERE user_id=?', req.user.id);
    return res.json({ standby: null });
  }
  const level=LEVELS.includes(req.body?.level) ? req.body.level : 'Medium';
  const until=now()+hours*3600;
  run(
    'INSERT INTO mock_standby (user_id, until, level) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET until=excluded.until, level=excluded.level',
    req.user.id,
    until,
    level,
  );
  res.json({ standby: { until, level } });
});

rooms.get('/standby/check', (req, res) => {
  const r=get(
    `SELECT r.id FROM rooms r JOIN room_members m ON m.room_id=r.id AND m.user_id=? JOIN mock_slots s ON s.id=r.slot_id
    WHERE r.kind='mock' AND r.status<>'ended' AND m.joined=0 AND r.started_at IS NULL AND s.start_at<? ORDER BY r.id DESC LIMIT 1`,
    req.user.id,
    now()+600,
  );
  res.json({
    room_id: r?.id||null,
    standby: get('SELECT until, level FROM mock_standby WHERE user_id=?', req.user.id)||null,
  });
});

rooms.post('/:id/standby', (req, res) => {
  const r=roomFor(req, res);
  if (!r) return;
  const uid=req.user.id,
    t=now();
  const s=r.slot_id ? get('SELECT * FROM mock_slots WHERE id=?', r.slot_id) : null;
  const gone=get(
    'SELECT user_id, role FROM room_members WHERE room_id=? AND user_id<>? AND joined=0',
    r.id,
    uid,
  );
  if (r.kind!=='mock'||!member(r.id, uid)?.joined||!s||!gone||r.started_at)
    return res.status(400).json({ error: 'Your partner is here or the mock has not been set up.' });
  if (t<s.start_at+5*60)
    return res.status(400).json({ error: 'Give your partner 5 minutes first.' });
  db.exec('BEGIN IMMEDIATE');
  try {
    const sb=get(
      `SELECT user_id FROM mock_standby WHERE until>? AND user_id NOT IN (SELECT user_id FROM room_members WHERE room_id=?)
      ORDER BY (level=?) DESC, until LIMIT 1`,
      t,
      r.id,
      s.level,
    );
    if (!sb) {
      db.exec('ROLLBACK');
      return res
        .status(404)
        .json({ error: 'No one is on standby right now. Try again in a few minutes.' });
    }
    run('DELETE FROM mock_standby WHERE user_id=?', sb.user_id);
    run('DELETE FROM room_members WHERE room_id=? AND user_id=?', r.id, gone.user_id);
    run(
      'INSERT INTO room_members (room_id, user_id, role) VALUES (?,?,?)',
      r.id,
      sb.user_id,
      gone.role,
    );
    record(gone.user_id, 'no_shows');
    if (s.guest_id===gone.user_id)
      run('UPDATE mock_slots SET guest_id=? WHERE id=?', sb.user_id, s.id);
    else run('UPDATE mock_slots SET host_id=? WHERE id=?', sb.user_id, s.id);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  res.json({ ok: true });
});

const STUN={ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] };
rooms.get('/ice/servers', async (req, res) => {
  const base={ iceServers: [STUN], relay: false };
  if (req.query.relay!=='1') return res.json(base);
  const id=process.env.TURN_KEY_ID,
    token=process.env.TURN_KEY_TOKEN;
  if (!id||!token) return res.json({ ...base, reason: 'No relay is set up.' });
  const d=new Date().toISOString(),
    month=d.slice(0, 7),
    day=d.slice(0, 10);
  const cap=+process.env.TURN_MONTHLY_CAP||3000,
    perDay=+process.env.TURN_DAILY_PER_USER||8;
  const used=get('SELECT COALESCE(SUM(n),0) n FROM turn_usage WHERE month=?', month).n;
  const mineToday=get(
    'SELECT COALESCE(SUM(n),0) n FROM turn_usage WHERE month=? AND user_id=? AND day=?',
    month,
    req.user.id,
    day,
  ).n;
  if (used>=cap||mineToday>=perDay)
    return res.json({ ...base, reason: 'The relay is resting for now.' });
  try {
    const r=await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ ttl: 3600 }),
      },
    );
    if (!r.ok) throw new Error(String(r.status));
    const j=await r.json();
    run(
      'INSERT INTO turn_usage (month, user_id, day, n) VALUES (?,?,?,1) ON CONFLICT(month, user_id, day) DO UPDATE SET n=n+1',
      month,
      req.user.id,
      day,
    );
    const servers=[].concat(j.iceServers||[]).map((s) => ({
      ...s,
      urls: [].concat(s.urls).filter((u) => !/:53\b/.test(u)),
    }));
    res.json({ iceServers: [STUN, ...servers], relay: true });
  } catch {
    res.json({ ...base, reason: 'The relay could not be reached.' });
  }
});
