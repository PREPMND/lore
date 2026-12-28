import { EventEmitter } from 'node:events';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { db, prep } from './db.js';
import { unlockedItems, themeLocked } from './store.js';
import { sendMail, actionEmail, appUrl } from './mail.js';
import { noteNetwork } from './guard.js';

try {
  db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0');
  db.exec('UPDATE users SET email_verified=1');
} catch {}
try {
  db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER DEFAULT 0');
} catch {}

db.exec(
  'CREATE TABLE IF NOT EXISTS daily_active (day TEXT NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (day, user_id)) WITHOUT ROWID',
);
const activeToday=new Map();
const noteActive=(id) => {
  const day=new Date().toISOString().slice(0, 10);
  if (activeToday.get(id)===day) return;
  activeToday.set(id, day);
  prep('INSERT OR IGNORE INTO daily_active (day, user_id) VALUES (?,?)').run(day, id);
};
db.exec(`CREATE TABLE IF NOT EXISTS email_tokens (
  hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL,
  expires_at TEXT NOT NULL, used_at TEXT
)`);

const SECRET=process.env.JWT_SECRET||'dev-only-secret-change-me';
if (!process.env.JWT_SECRET&&process.env.NODE_ENV==='production')
  throw new Error('JWT_SECRET must be set in production (see .env.example).');
if (!process.env.JWT_SECRET) console.warn('JWT_SECRET not set: using a development-only secret.');
const COOKIE='dsa_session';
const ADMIN_EMAILS=(process.env.ADMIN_EMAILS||'')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const hash=(pw, salt=randomBytes(16).toString('hex')) =>
  `${salt}:${scryptSync(pw, salt, 64).toString('hex')}`;
const verify=(pw, stored) => {
  try {
    const [salt, h]=stored.split(':');
    return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(pw, salt, 64));
  } catch {
    return false;
  }
};

const DUMMY_HASH=hash('not-a-real-password');
const PROD=process.env.NODE_ENV==='production';
export const isMember=(u) =>
  u.role==='admin'||
  (!!u.premium_until&&u.premium_until>new Date().toISOString().slice(0, 19).replace('T', ' '));
const publicUser=({
  password_hash,
  platform_stats,
  token_version,
  potion_rolled_at,
  potion_claimed_at,
  ...u
}) => ({
  ...u,
  plan: isMember(u) ? 'premium' : 'free',
  unlocked: unlockedItems(u),
  platform_stats: platform_stats ? JSON.parse(platform_stats) : null,
  crest: u.crest ? JSON.parse(u.crest) : null,
});
const setSession=(res, user) =>
  res.cookie(
    COOKIE,
    jwt.sign({ sub: user.id, v: user.token_version||0 }, SECRET, { expiresIn: '14d' }),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV==='production',
      maxAge: 14*864e5,
    },
  );

export const userIdFromCookie=(req) => {
  try {
    return jwt.verify(req.cookies?.[COOKIE]||'', SECRET, { algorithms: ['HS256'] }).sub;
  } catch {
    return null;
  }
};

const sha=(t) => createHash('sha256').update(t).digest('hex');
const iso=(ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

async function emailToken(user, kind) {
  const token=randomBytes(32).toString('hex');
  prep('DELETE FROM email_tokens WHERE user_id=? AND kind=? AND used_at IS NULL').run(
    user.id,
    kind,
  );
  prep('INSERT INTO email_tokens (hash, user_id, kind, expires_at) VALUES (?,?,?,?)').run(
    sha(token),
    user.id,
    kind,
    iso(Date.now()+(kind==='reset' ? 3600e3 : 48*3600e3)),
  );
  const url=`${appUrl()}/${kind==='reset' ? 'reset' : 'verify'}?token=${token}`;
  const m=
    kind==='reset'
      ? actionEmail(
          'Reset your password',
          'Someone (hopefully you) asked to reset the password for your DSA Expedition account. The link works for one hour.',
          'Choose a new password',
          url,
        )
      : actionEmail(
          'Confirm your email',
          'Confirm this address to finish setting up your DSA Expedition account.',
          'Confirm email',
          url,
        );
  await sendMail({
    to: user.email,
    subject:
      kind==='reset'
        ? 'Reset your DSA Expedition password'
        : 'Confirm your email for DSA Expedition',
    ...m,
  }).catch((e) => console.error('mail failed', e.message));
}

function useToken(token, kind) {
  const t=prep('SELECT * FROM email_tokens WHERE hash=? AND kind=?').get(
    sha(String(token||'')),
    kind,
  );
  if (!t||t.used_at||t.expires_at<iso(Date.now())) return null;
  return prep('UPDATE email_tokens SET used_at=? WHERE hash=? AND used_at IS NULL').run(
    iso(Date.now()),
    t.hash,
  ).changes
    ? t
    : null;
}

export function requireUser(req, res, next) {
  try {
    const { sub, v=0 }=jwt.verify(req.cookies[COOKIE]||'', SECRET, { algorithms: ['HS256'] });
    req.user=prep('SELECT * FROM users WHERE id=?').get(sub);
    if (!req.user||(req.user.token_version||0)!==v) throw new Error();
    noteNetwork(req.user, req.ip, isMember(req.user));
    noteActive(req.user.id);
    next();
  } catch {
    res.status(401).json({ error: 'Please sign in.' });
  }
}
export const requireAdmin=(req, res, next) =>
  requireUser(req, res, () =>
    req.user.role==='admin'
      ? next()
      : res.status(403).json({ error: 'The Question Studio is limited to admins.' }),
  );

export const authEvents=new EventEmitter();
const emit=(name, ...args) => {
  try {
    authEvents.emit(name, ...args);
  } catch (e) {
    console.error(name, e.message);
  }
};

export const authRouter=Router();
authRouter.post('/register', (req, res) => {
  const email=String(req.body?.email||'')
      .trim()
      .toLowerCase()
      .slice(0, 254),
    password=String(req.body?.password||''),
    name=String(req.body?.name||'')
      .trim()
      .slice(0, 60);
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email.' });
  if (password.length<8||password.length>200)
    return res.status(400).json({ error: 'Password must be 8 to 200 characters.' });
  if (prep('SELECT 1 FROM users WHERE email=?').get(email))
    return res.status(409).json({ error: 'An account with this email already exists.' });

  const first=!PROD&&!prep('SELECT COUNT(*) c FROM users').get().c;
  const role=first||ADMIN_EMAILS.includes(email) ? 'admin' : 'learner';
  const r=prep('INSERT INTO users (email,name,password_hash,role) VALUES (?,?,?,?)').run(
    email,
    name||email.split('@')[0],
    hash(password),
    role,
  );
  emit('registered', Number(r.lastInsertRowid), req.body);
  const user=prep('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
  setSession(res, user);
  emailToken(user, 'verify');
  res.json(publicUser(user));
});
authRouter.post('/login', (req, res) => {
  const user=prep('SELECT * FROM users WHERE email=?').get(
    String(req.body?.email||'')
      .trim()
      .toLowerCase(),
  );
  const ok=verify(
    String(req.body?.password||'').slice(0, 200),
    user?.password_hash||DUMMY_HASH,
  );
  if (!user||!ok) return res.status(401).json({ error: 'Email or password is incorrect.' });
  setSession(res, user);
  res.json(publicUser(user));
});
authRouter.post('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

const ERASE=[
  ['activity', 'user_id'],
  ['ai_scenarios', 'user_id'],
  ['awards', 'user_id'],
  ['calendar_tokens', 'user_id'],
  ['cf_attempts', 'user_id'],
  ['challenge_winners', 'user_id'],
  ['champion_messages', 'user_id'],
  ['daily_active', 'user_id'],
  ['drill_answers', 'user_id'],
  ['drill_sets', 'user_id'],
  ['email_tokens', 'user_id'],
  ['feed_time', 'user_id'],
  ['guild_champions', 'user_id'],
  ['import_records', 'user_id'],
  ['mock_attempts', 'user_id'],
  ['mock_record', 'user_id'],
  ['mock_standby', 'user_id'],
  ['network_seen', 'user_id'],
  ['platform_solves', 'user_id'],
  ['potion_tokens', 'user_id'],
  ['progress', 'user_id'],
  ['question_views', 'user_id'],
  ['revision_attempts', 'user_id'],
  ['room_members', 'user_id'],
  ['room_signals', 'from_id'],
  ['room_signals', 'to_id'],
  ['room_feedback', 'from_id'],
  ['room_feedback', 'to_id'],
  ['mock_slots', 'host_id'],
  ['mock_slots', 'guest_id'],
  ['rooms', 'host_id'],
  ['sparks', 'user_id'],
  ['turn_usage', 'user_id'],
  ['user_contests', 'user_id'],
  ['user_items', 'user_id'],
];

const tableExists=(t) =>
  !!prep("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);

authRouter.post('/delete', requireUser, (req, res) => {
  const u=req.user;
  if (!verify(String(req.body?.password||''), u.password_hash||''))
    return res.status(401).json({ error: 'That password is not right.' });
  if (u.role==='admin'&&prep("SELECT COUNT(*) n FROM users WHERE role='admin'").get().n<=1)
    return res
      .status(400)
      .json({ error: "You're the only admin. Add another admin before deleting this account." });
  db.exec('BEGIN IMMEDIATE');
  try {
    if (tableExists('collections')) {
      prep(
        'DELETE FROM collection_questions WHERE collection_id IN (SELECT id FROM collections WHERE user_id=?)',
      ).run(u.id);
      prep('DELETE FROM collections WHERE user_id=?').run(u.id);
    }
    if (tableExists('projects')) {
      if (tableExists('sparks'))
        prep(
          'DELETE FROM sparks WHERE project_id IN (SELECT id FROM projects WHERE user_id=?)',
        ).run(u.id);
      prep('DELETE FROM projects WHERE user_id=?').run(u.id);
    }
    for (const [t, c] of ERASE) if (tableExists(t)) prep(`DELETE FROM ${t} WHERE ${c}=?`).run(u.id);
    if (tableExists('colleges'))
      prep('UPDATE colleges SET requested_by=NULL WHERE requested_by=?').run(u.id);
    if (tableExists('admin_audit'))
      prep('UPDATE admin_audit SET actor_id=NULL WHERE actor_id=?').run(u.id);
    prep('UPDATE users SET referred_by=NULL WHERE referred_by=?').run(u.id);
    prep('DELETE FROM users WHERE id=?').run(u.id);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Could not delete the account. Nothing was removed.' });
  }
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

authRouter.post('/verify/send', requireUser, async (req, res) => {
  if (req.user.email_verified) return res.json({ ok: true, verified: true });
  await emailToken(req.user, 'verify');
  res.json({ ok: true });
});
authRouter.post('/verify', (req, res) => {
  const t=useToken(req.body?.token, 'verify');
  if (!t)
    return res.status(400).json({
      error: 'This link has expired or was already used. Send a new one from your account.',
    });
  prep('UPDATE users SET email_verified=1 WHERE id=?').run(t.user_id);
  emit('verified', t.user_id);
  res.json({ ok: true });
});

authRouter.post('/forgot', async (req, res) => {
  const user=prep('SELECT * FROM users WHERE email=?').get(
    String(req.body?.email||'')
      .trim()
      .toLowerCase()
      .slice(0, 254),
  );
  if (user) await emailToken(user, 'reset');
  res.json({
    ok: true,
    message: 'If an account exists for that email, a reset link is on its way.',
  });
});
authRouter.post('/reset', (req, res) => {
  const password=String(req.body?.password||'');
  if (password.length<8||password.length>200)
    return res.status(400).json({ error: 'Password must be 8 to 200 characters.' });
  const t=useToken(req.body?.token, 'reset');
  if (!t)
    return res
      .status(400)
      .json({ error: 'This reset link has expired or was already used. Ask for a new one.' });

  prep(
    'UPDATE users SET password_hash=?, token_version=COALESCE(token_version,0)+1, email_verified=1 WHERE id=?',
  ).run(hash(password), t.user_id);
  emit('verified', t.user_id);
  prep('DELETE FROM email_tokens WHERE user_id=? AND kind=? AND used_at IS NULL').run(
    t.user_id,
    'reset',
  );
  const user=prep('SELECT * FROM users WHERE id=?').get(t.user_id);
  setSession(res, user);
  res.json(publicUser(user));
});
authRouter.get('/me', requireUser, (req, res) => res.json(publicUser(req.user)));
authRouter.patch('/me', requireUser, (req, res) => {
  const b=req.body||{},
    u=req.user;

  const theme=
    /^[a-z][a-z0-9-]{1,31}$/.test(b.theme||'')&&!themeLocked(u, b.theme) ? b.theme : u.theme;
  const reveal=
    b.reveal_minutes!==undefined
      ? Math.min(Math.max(parseInt(b.reveal_minutes)||0, 0), 120)
      : u.reveal_minutes;
  const rm=b.reduced_motion!==undefined ? (b.reduced_motion ? 1 : 0) : u.reduced_motion;
  const handle=(v, cur) => (v===undefined ? cur : String(v).trim().slice(0, 40)||null);
  prep(
    'UPDATE users SET theme=?, reveal_minutes=?, reduced_motion=?, name=?, lc_username=?, cf_handle=?, onboarded=? WHERE id=?',
  ).run(
    theme,
    reveal,
    rm,
    String(b.name??'')
      .trim()
      .slice(0, 60)||u.name,
    handle(b.lc_username, u.lc_username),
    handle(b.cf_handle, u.cf_handle),
    b.onboarded ? 1 : u.onboarded,
    u.id,
  );

  if (b.lc_public!==undefined)
    prep('UPDATE users SET lc_public=? WHERE id=?').run(b.lc_public ? 1 : 0, u.id);
  res.json(publicUser(prep('SELECT * FROM users WHERE id=?').get(u.id)));
});
