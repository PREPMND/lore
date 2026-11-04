import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { db, parse, prep } from './db.js';
import { requireUser, requireAdmin } from './auth.js';

const UPLOADS=process.env.UPLOADS_DIR||'uploads';
const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const J=JSON.stringify;
const clean=(v, n=200) =>
  String(v??'')
    .trim()
    .slice(0, n);
const url=(v) => {
  const s=clean(v, 400);
  return !s||/^https?:\/\//i.test(s) ? s||null : undefined;
};

db.exec(`
CREATE TABLE IF NOT EXISTS colleges (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, short TEXT, state TEXT NOT NULL, city TEXT,
  status TEXT NOT NULL DEFAULT 'pending', requested_by INTEGER, note TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS college_name ON colleges(lower(name), lower(state));
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, college_id INTEGER,
  title TEXT NOT NULL, tagline TEXT, description TEXT, tech TEXT DEFAULT '[]', repo_url TEXT, demo_url TEXT, image_url TEXT,
  hidden INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sparks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, project_id)
);
CREATE TABLE IF NOT EXISTS awards (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, period TEXT NOT NULL, scope TEXT NOT NULL,
  college_id INTEGER, rank INTEGER NOT NULL, points INTEGER NOT NULL, period_start TEXT NOT NULL, period_end TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_id, period, scope, period_start)
);
`);
try {
  db.exec('ALTER TABLE users ADD COLUMN college_id INTEGER');
} catch {}
for (const col of [
  'certificate INTEGER DEFAULT 0',
  'claim_until TEXT',
  'claimed_at TEXT',
  'cert_name TEXT',
]) {
  try {
    db.exec(`ALTER TABLE awards ADD COLUMN ${col}`);
  } catch {}
}

export const RULES={ WEEK_MIN: 30, MONTH_MIN: 100, GUILD_MIN_CLIMBERS: 5, CLAIM_DAYS: 14 };

if (!get('SELECT COUNT(*) c FROM colleges').c) {
  const seed=db.prepare(
    "INSERT INTO colleges (name, short, state, city, status) VALUES (?,?,?,?,'approved')",
  );
  [
    ['Indian Institute of Technology Bombay', 'IIT Bombay', 'Maharashtra', 'Mumbai'],
    ['Indian Institute of Technology Delhi', 'IIT Delhi', 'Delhi', 'New Delhi'],
    ['Indian Institute of Technology Madras', 'IIT Madras', 'Tamil Nadu', 'Chennai'],
    ['Indian Institute of Technology Kanpur', 'IIT Kanpur', 'Uttar Pradesh', 'Kanpur'],
    ['Indian Institute of Technology Kharagpur', 'IIT Kharagpur', 'West Bengal', 'Kharagpur'],
    ['Indian Institute of Technology Roorkee', 'IIT Roorkee', 'Uttarakhand', 'Roorkee'],
    [
      'National Institute of Technology Tiruchirappalli',
      'NIT Trichy',
      'Tamil Nadu',
      'Tiruchirappalli',
    ],
    ['Birla Institute of Technology and Science, Pilani', 'BITS Pilani', 'Rajasthan', 'Pilani'],
    [
      'International Institute of Information Technology Hyderabad',
      'IIIT Hyderabad',
      'Telangana',
      'Hyderabad',
    ],
    ['Delhi Technological University', 'DTU', 'Delhi', 'New Delhi'],
    ['Netaji Subhas University of Technology', 'NSUT', 'Delhi', 'New Delhi'],
    ['Indraprastha Institute of Information Technology Delhi', 'IIIT Delhi', 'Delhi', 'New Delhi'],
    ['Vellore Institute of Technology', 'VIT Vellore', 'Tamil Nadu', 'Vellore'],
    ['Jadavpur University', 'Jadavpur', 'West Bengal', 'Kolkata'],
    ['College of Engineering Pune', 'COEP', 'Maharashtra', 'Pune'],
  ].forEach((c) => seed.run(...c));
}

const iso=(d) => d.toISOString().slice(0, 19).replace('T', ' ');
export function periodRange(period, offset=0) {
  const now=new Date();
  let start, end;
  if (period==='month') {
    start=new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()+offset, 1));
    end=new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth()+1, 1));
  } else {
    const day=(now.getUTCDay()+6)%7;
    start=new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()-day+offset*7),
    );
    end=new Date(start.getTime()+7*864e5);
  }
  return {
    start: iso(start),
    end: iso(end),
    startUnix: start.getTime()/1000,
    endUnix: end.getTime()/1000,
  };
}

function standings(r) {
  return all(
    `
    WITH s AS (
      SELECT user_id, question_id, MAX(CASE detail WHEN 'solved_independent' THEN 3 WHEN 'mastered' THEN 3 WHEN 'solved_hints' THEN 2 ELSE 0 END) pts
      FROM activity WHERE kind='status' AND at >= ? AND at < ? GROUP BY user_id, question_id),
    sp AS (SELECT user_id, SUM(pts) pts, SUM(pts > 0) n FROM s GROUP BY user_id),
    rv AS (SELECT user_id, COUNT(DISTINCT question_id) pts FROM revision_attempts WHERE outcome='clean' AND at >= ? AND at < ? GROUP BY user_id),
    sy AS (SELECT user_id, COUNT(*) pts FROM platform_solves WHERE first_solved >= ? AND first_solved < ? GROUP BY user_id)
    SELECT u.id, u.name, u.college_id, c.short college_short, c.name college, (u.premium_until > datetime('now')) premium,
      COALESCE(sp.pts, 0) solve_pts, COALESCE(sp.n, 0) solved, COALESCE(rv.pts, 0) revise_pts, COALESCE(sy.pts, 0) sync_pts,
      COALESCE(sp.pts, 0) + COALESCE(rv.pts, 0) + COALESCE(sy.pts, 0) points,
      (SELECT COUNT(*) FROM awards a WHERE a.user_id = u.id) awards
    FROM users u LEFT JOIN colleges c ON c.id = u.college_id AND c.status = 'approved'
    LEFT JOIN sp ON sp.user_id = u.id LEFT JOIN rv ON rv.user_id = u.id LEFT JOIN sy ON sy.user_id = u.id
    WHERE COALESCE(sp.pts, 0) + COALESCE(rv.pts, 0) + COALESCE(sy.pts, 0) > 0
    ORDER BY points DESC, solved DESC, u.id`,
    r.start,
    r.end,
    r.start,
    r.end,
    r.startUnix,
    r.endUnix,
  );
}

export const standingsFor=(r) => standings(r);

export function finalizeAwards() {
  for (const period of ['week', 'month']) {
    const r=periodRange(period,-1);
    if (get('SELECT 1 FROM awards WHERE period=? AND period_start=?', period, r.start)) continue;
    const rows=standings(r);
    const min=period==='week' ? RULES.WEEK_MIN : RULES.MONTH_MIN;
    const claimUntil=iso(
      new Date(new Date(r.end.replace(' ', 'T')+'Z').getTime()+RULES.CLAIM_DAYS*864e5),
    );
    const ins=db.prepare(
      `INSERT OR IGNORE INTO awards (user_id, period, scope, college_id, rank, points, period_start, period_end, code, certificate, claim_until) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    );
    const code=() => randomBytes(5).toString('hex').toUpperCase();
    rows
      .filter((u) => u.points>=min)
      .slice(0, 3)
      .forEach((u, i) =>
        ins.run(
          u.id,
          period,
          'global',
          u.college_id,
          i+1,
          u.points,
          r.start,
          r.end,
          code(),
          period==='month'||i===0 ? 1 : 0,
          claimUntil,
        ),
      );
    const climbers=new Map(),
      best=new Map();
    for (const u of rows)
      if (u.college_id) {
        climbers.set(u.college_id, (climbers.get(u.college_id)||0)+1);
        if (!best.has(u.college_id)) best.set(u.college_id, u);
      }
    for (const [cid, u] of best) {
      if (u.points<Math.ceil(min/3)) continue;
      ins.run(
        u.id,
        period,
        'guild',
        cid,
        1,
        u.points,
        r.start,
        r.end,
        code(),
        climbers.get(cid)>=RULES.GUILD_MIN_CLIMBERS&&u.points>=min ? 1 : 0,
        claimUntil,
      );
    }
  }
}

export const arena=Router();
export const arenaAdmin=Router();
arenaAdmin.use(requireAdmin);

arena.get('/colleges', requireUser, (req, res) => {
  const m=periodRange('month'),
    q=`%${clean(req.query.q, 80)}%`,
    state=clean(req.query.state, 60);
  res.json(
    all(
      `SELECT c.id, c.name, c.short, c.state, c.city,
      (SELECT COUNT(*) FROM users u WHERE u.college_id = c.id) members,
      (SELECT COUNT(*) FROM projects p WHERE p.college_id = c.id AND p.hidden = 0) projects
    FROM colleges c WHERE c.status = 'approved' AND (c.name LIKE ? OR c.short LIKE ? OR c.city LIKE ?) ${state ? 'AND c.state = ?' : ''}
    ORDER BY members DESC, c.name LIMIT 200`,
      q,
      q,
      q,
      ...(state ? [state] : []),
    ).map((c) => ({ ...c, month: m.start })),
  );
});
arena.get('/colleges/mine', requireUser, (req, res) => {
  res.json({
    college: req.user.college_id
      ? get(
          "SELECT id, name, short, state, city FROM colleges WHERE id=? AND status='approved'",
          req.user.college_id,
        )||null
      : null,
    requests: all(
      'SELECT id, name, short, state, city, status, note, created_at FROM colleges WHERE requested_by=? ORDER BY id DESC',
      req.user.id,
    ),
  });
});
arena.post('/colleges/request', requireUser, (req, res) => {
  const name=clean(req.body?.name, 120),
    state=clean(req.body?.state, 60),
    city=clean(req.body?.city, 60),
    short=clean(req.body?.short, 30);
  if (name.length<4||!state)
    return res.status(400).json({ error: 'Enter the full college name and its state.' });
  const dup=get(
    'SELECT id, status FROM colleges WHERE lower(name)=lower(?) AND lower(state)=lower(?)',
    name,
    state,
  );
  if (dup)
    return res.status(409).json({
      error:
        dup.status==='approved'
          ? 'That college is already listed: join it from the list.'
          : 'That college has already been requested and is waiting for review.',
    });
  if (
    get("SELECT COUNT(*) c FROM colleges WHERE requested_by=? AND status='pending'", req.user.id)
      .c>=3
  )
    return res.status(429).json({ error: 'You already have 3 requests waiting for review.' });
  const r=run(
    'INSERT INTO colleges (name, short, state, city, requested_by, note) VALUES (?,?,?,?,?,?)',
    name,
    short||null,
    state,
    city||null,
    req.user.id,
    clean(req.body?.note, 300)||null,
  );
  res.json({ id: Number(r.lastInsertRowid), status: 'pending' });
});
arena.post('/colleges/:id/join', requireUser, (req, res) => {
  const c=get(
    "SELECT id, short, name FROM colleges WHERE id=? AND status='approved'",
    +req.params.id,
  );
  if (!c) return res.status(404).json({ error: 'College not found or not approved yet.' });
  run('UPDATE users SET college_id=? WHERE id=?', c.id, req.user.id);
  run('UPDATE projects SET college_id=? WHERE user_id=?', c.id, req.user.id);
  res.json({ ok: true, college: c });
});
arena.post('/colleges/leave', requireUser, (req, res) => {
  run('UPDATE users SET college_id=NULL WHERE id=?', req.user.id);
  res.json({ ok: true });
});
arena.get('/colleges/:id', requireUser, (req, res) => {
  const c=get(
    "SELECT id, name, short, state, city, created_at FROM colleges WHERE id=? AND status='approved'",
    +req.params.id,
  );
  if (!c) return res.status(404).json({ error: 'College not found.' });
  const month=standings(periodRange('month')).filter((u) => u.college_id===c.id);
  res.json({
    college: c,
    members: get('SELECT COUNT(*) n FROM users WHERE college_id=?', c.id).n,
    standings: month
      .slice(0, 25)
      .map(({ id, name, points, awards }) => ({ id, name, points, awards })),
    projects: listProjects(req.user.id, { college: c.id, sort: 'top', limit: 12 }),
    awards: all(
      `SELECT a.*, u.name FROM awards a JOIN users u ON u.id=a.user_id WHERE a.college_id=? ORDER BY a.period_end DESC, a.rank LIMIT 20`,
      c.id,
    ),
  });
});

arena.get('/leaderboard', requireUser, (req, res) => {
  finalizeAwards();
  const period=req.query.period==='month' ? 'month' : 'week',
    offset=req.query.offset==='-1' ?-1 : 0,
    scope=String(req.query.scope||'global');
  const r=periodRange(period, offset);
  let rows=standings(r);
  if (scope==='guilds') {
    const by=new Map();
    for (const u of rows)
      if (u.college_id) {
        const g=by.get(u.college_id)||{
          id: u.college_id,
          name: u.college,
          short: u.college_short,
          points: 0,
          climbers: 0,
          top: u.name,
        };
        g.points+=u.points;
        g.climbers++;
        by.set(u.college_id, g);
      }
    return res.json({
      period,
      offset,
      range: r,
      scope,
      rows: [...by.values()].sort((a, b) => b.points-a.points),
    });
  }
  if (scope==='guild')
    rows=req.user.college_id ? rows.filter((u) => u.college_id===req.user.college_id) : [];
  const me=rows.findIndex((u) => u.id===req.user.id);
  const pub=({ id, name, college_id, college, college_short, points, awards, premium }) => ({
    id,
    name,
    college_id,
    college,
    college_short,
    points,
    awards,
    premium: !!premium,
  });
  res.json({
    period,
    offset,
    range: r,
    scope,
    rows: rows.slice(0, 100).map(pub),
    me: me>=0 ? { rank: me+1, points: rows[me].points } : null,
    hasGuild: !!req.user.college_id,
  });
});
arena.get('/hall', requireUser, (req, res) => {
  finalizeAwards();

  res.json(
    all(`SELECT a.id, a.period, a.scope, a.rank, a.points, a.period_start, a.period_end, CASE WHEN a.claimed_at IS NOT NULL THEN a.code END code, u.name, c.short college_short, c.name college
    FROM awards a JOIN users u ON u.id=a.user_id LEFT JOIN colleges c ON c.id=a.college_id ORDER BY a.period_end DESC, a.scope='guild', a.rank LIMIT 60`),
  );
});
arena.get('/me/awards', requireUser, (req, res) => {
  finalizeAwards();
  res.json({
    rules: RULES,
    now: iso(new Date()),
    awards: all(
      `SELECT a.*, c.short college_short, c.name college FROM awards a LEFT JOIN colleges c ON c.id=a.college_id WHERE a.user_id=? ORDER BY a.period_end DESC, a.rank`,
      req.user.id,
    ),
  });
});
arena.post('/me/awards/:id/claim', requireUser, (req, res) => {
  const a=get('SELECT * FROM awards WHERE id=? AND user_id=?',+req.params.id, req.user.id);
  if (!a||!a.certificate)
    return res.status(404).json({ error: 'No certificate to claim for this laurel.' });
  if (a.claimed_at) return res.json({ code: a.code });
  if (iso(new Date())>a.claim_until)
    return res.status(410).json({ error: 'The claim window for this certificate has closed.' });
  const name=clean(req.body?.name, 60).replace(/[<>]/g, '');
  if (name.length<2)
    return res.status(400).json({ error: 'Enter the name to print on the certificate.' });
  run("UPDATE awards SET claimed_at=datetime('now'), cert_name=? WHERE id=?", name, a.id);
  res.json({ code: a.code });
});

arena.get('/certificate/:code', (req, res) => {
  const a=get(
    `SELECT a.period, a.scope, a.rank, a.points, a.period_start, a.period_end, a.code, a.claimed_at, a.cert_name name, c.name college
    FROM awards a LEFT JOIN colleges c ON c.id=a.college_id WHERE a.code=? AND a.certificate=1 AND a.claimed_at IS NOT NULL`,
    clean(req.params.code, 20).toUpperCase(),
  );
  if (!a) return res.status(404).json({ error: 'Certificate not found.' });
  a.serial=`DSA-${a.period==='week' ? 'W' : 'M'}-${a.period_start.slice(0, 4)}-${a.code}`;
  res.json(a);
});

arena.get('/me/summary', requireUser, (req, res) => {
  const week=standings(periodRange('week')),
    month=standings(periodRange('month'));
  const wi=week.findIndex((u) => u.id===req.user.id),
    mi=month.findIndex((u) => u.id===req.user.id);
  const top=(rows) =>
    rows.slice(0, 5).map(({ id, name, college_short, points, premium }) => ({
      id,
      name,
      college_short,
      points,
      premium: !!premium,
    }));
  res.json({
    college: req.user.college_id
      ? get(
          "SELECT id, name, short FROM colleges WHERE id=? AND status='approved'",
          req.user.college_id,
        )||null
      : null,
    week: {
      rank: wi>=0 ? wi+1 : null,
      points: wi>=0 ? week[wi].points : 0,
      climbers: week.length,
      top: top(week),
    },
    month: { rank: mi>=0 ? mi+1 : null, points: mi>=0 ? month[mi].points : 0 },
    projects: all(
      `SELECT p.id, p.title, p.image_url, (SELECT COUNT(*) FROM sparks s WHERE s.project_id=p.id) sparks FROM projects p WHERE p.user_id=? AND p.hidden=0 ORDER BY sparks DESC, p.id DESC LIMIT 4`,
      req.user.id,
    ),
    sparks: get(
      'SELECT COUNT(*) n FROM sparks s JOIN projects p ON p.id=s.project_id WHERE p.user_id=?',
      req.user.id,
    ).n,
    laurels: get('SELECT COUNT(*) n FROM awards WHERE user_id=?', req.user.id).n,
    claimable: get(
      "SELECT COUNT(*) n FROM awards WHERE user_id=? AND certificate=1 AND claimed_at IS NULL AND claim_until >= datetime('now')",
      req.user.id,
    ).n,
  });
});

function listProjects(uid, { college, sort='top', q='', limit=60, user }={}) {
  const where=['p.hidden = 0'],
    args=[uid];
  if (college) {
    where.push('p.college_id = ?');
    args.push(+college);
  }
  if (user) {
    where.push('p.user_id = ?');
    args.push(+user);
  }
  if (q) {
    where.push('(p.title LIKE ? OR p.tagline LIKE ? OR p.tech LIKE ?)');
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const order=
    sort==='new'
      ? 'p.created_at DESC'
      : sort==='month'
        ? 'month_sparks DESC, sparks DESC, p.created_at DESC'
        : 'sparks DESC, p.created_at DESC';
  const m=periodRange('month');
  return all(
    `SELECT p.id, p.title, p.tagline, p.tech, p.image_url, p.repo_url, p.demo_url, p.created_at, p.user_id, u.name author, c.short college_short, c.name college, p.college_id,
      (SELECT COUNT(*) FROM sparks s WHERE s.project_id = p.id) sparks,
      (SELECT COUNT(*) FROM sparks s WHERE s.project_id = p.id AND s.at >= '${m.start}') month_sparks,
      EXISTS(SELECT 1 FROM sparks s WHERE s.project_id = p.id AND s.user_id = ?) sparked
    FROM projects p JOIN users u ON u.id = p.user_id LEFT JOIN colleges c ON c.id = p.college_id
    WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${Math.min(Math.max(+limit||60, 1), 100)}`,
    ...args,
  ).map((r) => parse(r, ['tech']));
}
arena.get('/projects', requireUser, (req, res) =>
  res.json(
    listProjects(req.user.id, {
      college: req.query.college,
      sort: req.query.sort,
      q: clean(req.query.q, 80),
      user: req.query.user,
    }),
  ),
);
arena.get('/projects/:id', requireUser, (req, res) => {
  const p=parse(
    get(
      `SELECT p.*, u.name author, c.short college_short, c.name college, (SELECT COUNT(*) FROM sparks s WHERE s.project_id=p.id) sparks,
    EXISTS(SELECT 1 FROM sparks s WHERE s.project_id=p.id AND s.user_id=?) sparked FROM projects p JOIN users u ON u.id=p.user_id LEFT JOIN colleges c ON c.id=p.college_id WHERE p.id=?`,
      req.user.id,
      +req.params.id,
    ),
    ['tech'],
  );
  if (!p||(p.hidden&&p.user_id!==req.user.id&&req.user.role!=='admin'))
    return res.status(404).json({ error: 'Project not found.' });
  res.json(p);
});
function projectBody(b) {
  const title=clean(b.title, 90);
  if (title.length<3) return { error: 'Give the project a title (at least 3 characters).' };
  const repo=url(b.repo_url),
    demo=url(b.demo_url),
    img=clean(b.image_url, 300)||null;
  if (repo===undefined||demo===undefined)
    return { error: 'Links must start with http:// or https://' };
  if (img&&!/^(\/uploads\/|https?:\/\/)/.test(img)) return { error: 'Invalid image.' };
  const tech=(Array.isArray(b.tech) ? b.tech : String(b.tech||'').split(','))
    .map((t) => clean(t, 24))
    .filter(Boolean)
    .slice(0, 12);
  return {
    title,
    tagline: clean(b.tagline, 140)||null,
    description: clean(b.description, 6000)||null,
    tech: J(tech),
    repo_url: repo,
    demo_url: demo,
    image_url: img,
  };
}
arena.post('/projects', requireUser, (req, res) => {
  const d=projectBody(req.body||{});
  if (d.error) return res.status(400).json(d);
  if (
    get(
      "SELECT COUNT(*) c FROM projects WHERE user_id=? AND created_at > datetime('now','-1 day')",
      req.user.id,
    ).c>=5
  )
    return res.status(429).json({ error: 'You can add up to 5 projects a day.' });
  const r=run(
    `INSERT INTO projects (user_id, college_id, title, tagline, description, tech, repo_url, demo_url, image_url) VALUES (?,?,?,?,?,?,?,?,?)`,
    req.user.id,
    req.user.college_id||null,
    d.title,
    d.tagline,
    d.description,
    d.tech,
    d.repo_url,
    d.demo_url,
    d.image_url,
  );
  res.json({ id: Number(r.lastInsertRowid) });
});
const ownProject=(req, res) => {
  const p=get('SELECT * FROM projects WHERE id=?',+req.params.id);
  if (!p||(p.user_id!==req.user.id&&req.user.role!=='admin')) {
    res.status(404).json({ error: 'Project not found.' });
    return null;
  }
  return p;
};
arena.put('/projects/:id', requireUser, (req, res) => {
  const p=ownProject(req, res);
  if (!p) return;
  const d=projectBody(req.body||{});
  if (d.error) return res.status(400).json(d);
  run(
    `UPDATE projects SET title=?, tagline=?, description=?, tech=?, repo_url=?, demo_url=?, image_url=?, updated_at=datetime('now') WHERE id=?`,
    d.title,
    d.tagline,
    d.description,
    d.tech,
    d.repo_url,
    d.demo_url,
    d.image_url,
    p.id,
  );
  res.json({ ok: true });
});
arena.delete('/projects/:id', requireUser, (req, res) => {
  const p=ownProject(req, res);
  if (!p) return;
  run('DELETE FROM projects WHERE id=?', p.id);
  res.json({ ok: true });
});
arena.post('/projects/:id/spark', requireUser, (req, res) => {
  const p=get('SELECT id, user_id FROM projects WHERE id=? AND hidden=0',+req.params.id);
  if (!p) return res.status(404).json({ error: 'Project not found.' });
  if (p.user_id===req.user.id)
    return res.status(400).json({ error: "You can't spark your own project." });
  const had=get('SELECT 1 FROM sparks WHERE user_id=? AND project_id=?', req.user.id, p.id);
  if (had) run('DELETE FROM sparks WHERE user_id=? AND project_id=?', req.user.id, p.id);
  else run('INSERT INTO sparks (user_id, project_id) VALUES (?,?)', req.user.id, p.id);
  res.json({
    sparked: !had,
    sparks: get('SELECT COUNT(*) n FROM sparks WHERE project_id=?', p.id).n,
  });
});

arena.post('/upload', requireUser, (req, res) => {
  const m=/^data:(image\/(png|jpeg|webp|gif));base64,(.+)$/.exec(req.body?.dataUrl||'');
  if (!m) return res.status(400).json({ error: 'Upload a PNG, JPEG, WebP or GIF image.' });
  const buf=Buffer.from(m[3], 'base64');
  if (buf.length>3*1024*1024)
    return res.status(413).json({ error: 'Images must be under 3 MB.' });
  const name=`p-${Date.now()}-${randomBytes(4).toString('hex')}.${m[2].replace('jpeg', 'jpg')}`;
  writeFileSync(`${UPLOADS}/${name}`, buf);
  res.json({ url: `/uploads/${name}` });
});

arenaAdmin.get('/colleges', (req, res) => {
  const status=['pending', 'approved', 'rejected'].includes(req.query.status)
    ? req.query.status
    : 'pending';
  res.json(
    all(
      `SELECT c.*, u.name requester, u.email requester_email, (SELECT COUNT(*) FROM users m WHERE m.college_id=c.id) members
    FROM colleges c LEFT JOIN users u ON u.id=c.requested_by WHERE c.status=? ORDER BY c.created_at DESC LIMIT 200`,
      status,
    ),
  );
});
arenaAdmin.patch('/colleges/:id', (req, res) => {
  const c=get('SELECT * FROM colleges WHERE id=?',+req.params.id);
  if (!c) return res.status(404).json({ error: 'College not found.' });
  const b=req.body||{},
    status=['pending', 'approved', 'rejected'].includes(b.status) ? b.status : c.status;
  const name=clean(b.name??c.name, 120),
    state=clean(b.state??c.state, 60);
  if (name.length<4||!state)
    return res.status(400).json({ error: 'Name and state are required.' });
  try {
    run(
      `UPDATE colleges SET name=?, short=?, state=?, city=?, status=?, reviewed_at=datetime('now') WHERE id=?`,
      name,
      clean(b.short??c.short, 30)||null,
      state,
      clean(b.city??c.city, 60)||null,
      status,
      c.id,
    );
  } catch {
    return res.status(409).json({ error: 'Another college already has that name in that state.' });
  }

  if (status==='approved'&&c.requested_by)
    run('UPDATE users SET college_id=? WHERE id=? AND college_id IS NULL', c.id, c.requested_by);
  res.json({ ok: true });
});
arenaAdmin.patch('/projects/:id', (req, res) => {
  run('UPDATE projects SET hidden=? WHERE id=?', req.body?.hidden ? 1 : 0,+req.params.id);
  res.json({ ok: true });
});
