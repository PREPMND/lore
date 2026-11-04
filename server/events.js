import { Router } from 'express';
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { db, prep } from './db.js';
import { requireUser, requireAdmin } from './auth.js';
import { standingsFor, periodRange } from './arena.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const UPLOADS=process.env.UPLOADS_DIR||'uploads';
const clean=(v, n) =>
  String(v??'')
    .trim()
    .slice(0, n);
const url=(v) => {
  const s=clean(v, 400);
  return !s||/^https?:\/\//i.test(s) ? s||null : undefined;
};

db.exec(`
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, organizer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('hackathon','inter-college','intra-college')), college_id INTEGER,
  title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', link TEXT, banner_url TEXT, starts_on TEXT, ends_on TEXT,
  results TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS events_status_start ON events(status, starts_on);
CREATE TABLE IF NOT EXISTS guild_champions (period TEXT NOT NULL, college_id INTEGER NOT NULL, user_id INTEGER NOT NULL, place INTEGER NOT NULL, PRIMARY KEY (period, college_id, user_id));
CREATE TABLE IF NOT EXISTS champion_messages (id INTEGER PRIMARY KEY, period TEXT NOT NULL, college_id INTEGER NOT NULL, user_id INTEGER NOT NULL, body TEXT NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS champion_messages_room ON champion_messages(period, college_id, id);`);

export function currentChampions() {
  const r=periodRange('month',-1),
    period=r.start.slice(0, 7);
  if (!get('SELECT 1 FROM guild_champions WHERE period=? LIMIT 1', period)) {
    const byGuild=new Map();
    for (const s of standingsFor(r)) {
      if (!s.college_id||!s.points) continue;
      const list=byGuild.get(s.college_id)||[];
      if (list.length<4) {
        list.push(s);
        byGuild.set(s.college_id, list);
      }
    }
    for (const [cid, list] of byGuild)
      list.forEach((s, i) =>
        run(
          'INSERT OR IGNORE INTO guild_champions (period, college_id, user_id, place) VALUES (?,?,?,?)',
          period,
          cid,
          s.id,
          i+1,
        ),
      );

    if (!byGuild.size)
      run(
        'INSERT OR IGNORE INTO guild_champions (period, college_id, user_id, place) VALUES (?,0,0,0)',
        period,
      );
  }
  return period;
}
const championOf=(user) => {
  const period=currentChampions();
  return get(
    'SELECT * FROM guild_champions WHERE period=? AND user_id=? AND college_id=?',
    period,
    user.id,
    user.college_id||-1,
  )
    ? period
    : null;
};

export const events=Router();

events.get('/champions', requireUser, (req, res) => {
  const period=currentChampions(),
    cid=req.user.college_id;
  const champs=cid
    ? all(
        'SELECT g.place, u.name FROM guild_champions g JOIN users u ON u.id=g.user_id WHERE g.period=? AND g.college_id=? ORDER BY g.place',
        period,
        cid,
      )
    : [];
  res.json({ period, champions: champs, isChampion: !!championOf(req.user) });
});

const roomOf=(req, src) =>
  req.user.role==='admin'&&+src?.college ?+src.college : req.user.college_id||0;
events.get('/champions/chat', requireUser, (req, res) => {
  const period=championOf(req.user);
  if (!period&&req.user.role!=='admin')
    return res
      .status(403)
      .json({ error: "The champions' room is for this month's top four in your guild." });
  const after=Math.max(0, parseInt(req.query.after)||0),
    room=roomOf(req, req.query);
  res.json(
    all(
      `SELECT m.id, m.body, m.at, u.name, m.user_id = ? mine FROM champion_messages m JOIN users u ON u.id=m.user_id
    WHERE m.period=? AND m.college_id=? AND m.id > ? ORDER BY m.id DESC LIMIT 100`,
      req.user.id,
      period||currentChampions(),
      room,
      after,
    ).reverse(),
  );
});
events.post('/champions/chat', requireUser, (req, res) => {
  const period=championOf(req.user)||(req.user.role==='admin' ? currentChampions() : null);
  if (!period)
    return res
      .status(403)
      .json({ error: "The champions' room is for this month's top four in your guild." });
  const room=roomOf(req, req.body);
  if (!room) return res.status(400).json({ error: 'Choose a room.' });
  const body=clean(req.body?.body, 500);
  if (!body) return res.status(400).json({ error: 'Write a message.' });
  if (
    get(
      "SELECT COUNT(*) n FROM champion_messages WHERE user_id=? AND at > datetime('now','-1 minute')",
      req.user.id,
    ).n>=10
  )
    return res.status(429).json({ error: 'Slow down a little.' });
  const r=run(
    'INSERT INTO champion_messages (period, college_id, user_id, body) VALUES (?,?,?,?)',
    period,
    room,
    req.user.id,
    body,
  );
  res.json({ id: Number(r.lastInsertRowid) });
});

events.get('/events', requireUser, (req, res) => {
  const kind=['hackathon', 'inter-college', 'intra-college'].includes(req.query.kind)
    ? req.query.kind
    : null;
  const rows=all(
    `SELECT e.id, e.kind, e.title, e.description, e.link, e.banner_url, e.starts_on, e.ends_on, e.results, e.college_id, c.short college, u.name organizer, e.organizer_id = ? mine
    FROM events e JOIN users u ON u.id=e.organizer_id LEFT JOIN colleges c ON c.id=e.college_id
    WHERE e.status='approved' ${kind ? 'AND e.kind=?' : ''} AND (e.kind <> 'intra-college' OR e.college_id = ?)
    ORDER BY (e.ends_on IS NOT NULL AND e.ends_on < date('now')), e.starts_on LIMIT 60`,
    req.user.id,
    ...(kind ? [kind] : []),
    req.user.college_id||-1,
  );
  const mine=all(
    "SELECT id, title, status FROM events WHERE organizer_id=? AND status <> 'approved' ORDER BY id DESC LIMIT 10",
    req.user.id,
  );
  res.json({ events: rows, pending: mine });
});
function eventBody(b, user) {
  const title=clean(b.title, 100);
  if (title.length<4) return { error: 'Give the event a title.' };
  const kind=['hackathon', 'inter-college', 'intra-college'].includes(b.kind) ? b.kind : null;
  if (!kind) return { error: 'Choose what kind of event it is.' };
  if (kind==='intra-college'&&!user.college_id)
    return { error: 'Join your guild first to post an intra-college event.' };
  const link=url(b.link);
  if (link===undefined) return { error: 'Links must start with http:// or https://' };
  const banner=clean(b.banner_url, 200)||null;
  if (banner&&!/^\/uploads\/ev-\d+-[0-9a-f]{8}\.(png|jpg|webp)$/.test(banner))
    return { error: 'Upload the banner here.' };
  const date=(v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')) ? v : null);
  return {
    kind,
    title,
    description: clean(b.description, 3000),
    link,
    banner_url: banner,
    starts_on: date(b.starts_on),
    ends_on: date(b.ends_on),
    college_id: kind==='intra-college' ? user.college_id : null,
  };
}
events.post('/events', requireUser, (req, res) => {
  const d=eventBody(req.body||{}, req.user);
  if (d.error) return res.status(400).json(d);
  if (
    get(
      "SELECT COUNT(*) n FROM events WHERE organizer_id=? AND created_at > datetime('now','-1 day')",
      req.user.id,
    ).n>=3
  )
    return res.status(429).json({ error: 'You can post up to 3 events a day.' });
  const status=req.user.role==='admin' ? 'approved' : 'pending';
  const r=run(
    'INSERT INTO events (organizer_id, kind, college_id, title, description, link, banner_url, starts_on, ends_on, status) VALUES (?,?,?,?,?,?,?,?,?,?)',
    req.user.id,
    d.kind,
    d.college_id,
    d.title,
    d.description,
    d.link,
    d.banner_url,
    d.starts_on,
    d.ends_on,
    status,
  );
  res.json({ id: Number(r.lastInsertRowid), status });
});

events.put('/events/:id/results', requireUser, (req, res) => {
  const e=get('SELECT * FROM events WHERE id=?',+req.params.id);
  if (!e||(e.organizer_id!==req.user.id&&req.user.role!=='admin'))
    return res.status(404).json({ error: 'Event not found.' });
  run('UPDATE events SET results=? WHERE id=?', clean(req.body?.results, 1000)||null, e.id);
  res.json({ ok: true });
});

events.post('/events/banner', requireUser, (req, res) => {
  const m=/^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(req.body?.dataUrl||'');
  if (!m) return res.status(400).json({ error: 'Upload a PNG, JPEG or WebP banner.' });
  const buf=Buffer.from(m[2], 'base64');
  if (buf.length>2*1024*1024)
    return res.status(413).json({ error: 'Banners must be under 2 MB.' });
  const name=`ev-${req.user.id}-${randomBytes(4).toString('hex')}.${m[1].replace('jpeg', 'jpg')}`;
  writeFileSync(`${UPLOADS}/${name}`, buf);
  res.json({ url: `/uploads/${name}` });
});

export const eventsAdmin=Router();
eventsAdmin.use((req, res, next) => requireAdmin(req, res, next));
eventsAdmin.get('/', (req, res) =>
  res.json({
    events: all(
      "SELECT e.*, u.name organizer, u.email FROM events e JOIN users u ON u.id=e.organizer_id ORDER BY e.status='pending' DESC, e.id DESC LIMIT 100",
    ),
    messages: all(
      'SELECT m.id, m.body, m.at, u.name, c.short college FROM champion_messages m JOIN users u ON u.id=m.user_id LEFT JOIN colleges c ON c.id=m.college_id ORDER BY m.id DESC LIMIT 50',
    ),
  }),
);
eventsAdmin.patch('/:id', (req, res) => {
  const status=['approved', 'hidden', 'pending'].includes(req.body?.status)
    ? req.body.status
    : null;
  if (!status||!run('UPDATE events SET status=? WHERE id=?', status,+req.params.id).changes)
    return res.status(400).json({ error: 'Nothing to change.' });
  res.json({ ok: true });
});

eventsAdmin.get('/rooms', (req, res) => {
  const period=currentChampions();
  res.json(
    all(
      `SELECT c.id, c.name, c.short, (SELECT COUNT(*) FROM guild_champions g WHERE g.period=? AND g.college_id=c.id) champions,
      (SELECT COUNT(*) FROM champion_messages m WHERE m.period=? AND m.college_id=c.id) messages
    FROM colleges c WHERE c.status='approved' AND EXISTS (SELECT 1 FROM guild_champions g WHERE g.period=? AND g.college_id=c.id) ORDER BY messages DESC`,
      period,
      period,
      period,
    ),
  );
});
eventsAdmin.delete('/messages/:id', (req, res) => {
  run('DELETE FROM champion_messages WHERE id=?',+req.params.id);
  res.json({ ok: true });
});
