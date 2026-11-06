import { Router } from 'express';
import { createHash, timingSafeEqual, randomBytes } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, prep } from './db.js';
import { requireAdmin, hash } from './auth.js';
import { importSnapshot } from './snapshot.js';

db.exec(
  `CREATE TABLE IF NOT EXISTS admin_audit (id INTEGER PRIMARY KEY, actor_id INTEGER, action TEXT NOT NULL, target TEXT NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP)`,
);

const digest=(s) => createHash('sha256').update(String(s)).digest();

export const ownerKeyOk=(key) => {
  const k=process.env.OWNER_KEY||'';
  return k.length>=12&&timingSafeEqual(digest(key||''), digest(k));
};
const log=(req, action, target) =>
  prep('INSERT INTO admin_audit (actor_id, action, target) VALUES (?,?,?)').run(
    req.user.id,
    action,
    target,
  );

export const team=Router();
team.use((req, res, next) => requireAdmin(req, res, next));

team.get('/', (req, res) =>
  res.json({
    enabled: (process.env.OWNER_KEY||'').length>=12,
    admins: prep(
      "SELECT id, name, email, created_at FROM users WHERE role='admin' ORDER BY id",
    ).all(),
    log: prep(
      'SELECT a.action, a.target, a.at, u.name actor FROM admin_audit a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 20',
    ).all(),
  }),
);

team.post('/', (req, res) => {
  if (!ownerKeyOk(req.body?.key)) return res.status(403).json({ error: 'Wrong owner key.' });
  const email=String(req.body?.email||'')
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: 'Enter a valid email.' });
  const u=prep('SELECT id, role FROM users WHERE email=?').get(email);
  if (u) {
    if (u.role==='admin') return res.status(400).json({ error: 'Already an admin.' });
    prep("UPDATE users SET role='admin', token_version=COALESCE(token_version,0)+1 WHERE id=?").run(
      u.id,
    );
  } else {
    const pw=String(req.body?.password||'');
    if (pw.length<10)
      return res.status(400).json({
        error: 'No account with that email. Give a password of 10+ characters to create one.',
      });
    prep(
      "INSERT INTO users (email, name, password_hash, role, onboarded, email_verified) VALUES (?,?,?,'admin',0,1)",
    ).run(email, email.split('@')[0], hash(pw));
  }
  log(req, u ? 'promoted' : 'created', email);
  res.json({ ok: true });
});

team.delete('/:id', (req, res) => {
  if (!ownerKeyOk(req.body?.key)) return res.status(403).json({ error: 'Wrong owner key.' });
  const u=prep("SELECT id, email FROM users WHERE id=? AND role='admin'").get(+req.params.id);
  if (!u) return res.status(404).json({ error: 'Not an admin.' });
  if (prep("SELECT COUNT(*) n FROM users WHERE role='admin'").get().n<=1)
    return res.status(400).json({ error: "You can't remove the last admin." });
  prep("UPDATE users SET role='learner', token_version=COALESCE(token_version,0)+1 WHERE id=?").run(
    u.id,
  );
  log(req, 'removed', u.email);
  res.json({ ok: true, self: u.id===req.user.id });
});

team.post('/backup', (req, res) => {
  if (!ownerKeyOk(req.body?.key)) return res.status(403).json({ error: 'Wrong owner key.' });
  const which=req.body?.which==='content' ? 'content' : 'users';
  const dir=join(tmpdir(), `dsa-backup-${randomBytes(6).toString('hex')}`);
  mkdirSync(dir, { recursive: true });
  const file=join(dir, `${which}-${new Date().toISOString().slice(0, 10)}.db`);
  db.prepare(which==='content' ? 'VACUUM content INTO ?' : 'VACUUM main INTO ?').run(file);
  log(req, 'downloaded backup', which);
  res.download(file, (err) => {
    rmSync(dir, { recursive: true, force: true });
    if (err&&!res.headersSent) res.status(500).end();
  });
});

team.post('/import-content', (req, res) => {
  if (!ownerKeyOk(req.body?.key)) return res.status(403).json({ error: 'Wrong owner key.' });
  const dir=join(tmpdir(), `dsa-import-${randomBytes(6).toString('hex')}`);
  mkdirSync(dir, { recursive: true });
  db.prepare('VACUUM content INTO ?').run(join(dir, 'content-before-import.db'));
  try {
    const rows=importSnapshot(db, req.body?.snapshot);
    log(req, 'imported question bank', `${rows} rows`);
    res.json({ ok: true, rows });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
