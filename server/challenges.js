import { Router } from 'express';
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { db, prep } from './db.js';
import { requireUser, requireAdmin } from './auth.js';
import { grantItem, getItem } from './store.js';
import { sendMail, actionEmail, appUrl } from './mail.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const iso=(ms=Date.now()) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const PRIVATE=process.env.PRIVATE_DIR||'data/private';
mkdirSync(PRIVATE, { recursive: true });

db.exec(`
CREATE TABLE IF NOT EXISTS content.challenges (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', starts_on TEXT, ends_on TEXT,
  rewards TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'open', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS challenge_winners (
  id INTEGER PRIMARY KEY, challenge_id INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, place INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'awaiting_proof', -- awaiting_proof → in_review → verified | rejected (rejected can resubmit)
  proof_file TEXT, proof_type TEXT, submitted_at TEXT, reviewed_at TEXT, reviewer_id INTEGER, note TEXT,
  new_college_id INTEGER, rewards_granted TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (challenge_id, user_id)
);`);
for (const col of ['badge_label TEXT', 'badge_icon TEXT', 'badge_until TEXT']) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}

function cleanRewards(r={}) {
  const items=(Array.isArray(r.items) ? r.items : [])
    .map(String)
    .filter((id) => getItem(id))
    .slice(0, 20);
  return {
    premium_days: Math.min(Math.max(parseInt(r.premium_days)||0, 0), 365),
    items,
    badge: r.badge?.label
      ? {
          label: String(r.badge.label).trim().slice(0, 32),
          icon: ['crown', 'trophy', 'gem', 'flame', 'spark', 'crest'].includes(r.badge.icon)
            ? r.badge.icon
            : 'trophy',
          days: Math.min(Math.max(parseInt(r.badge.days)||7, 1), 90),
        }
      : null,
    institution_change: !!r.institution_change,
  };
}

function sniff(buf) {
  if (buf.subarray(0, 5).toString('latin1')==='%PDF-') return 'pdf';
  if (buf[0]===0x89&&buf.subarray(1, 4).toString('latin1')==='PNG') return 'png';
  if (buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff) return 'jpg';
  return null;
}
const deleteProof=(w) => {
  if (w.proof_file) {
    try {
      rmSync(join(PRIVATE, w.proof_file), { force: true });
    } catch {}
  }
};

function grantRewards(w, rewards, grantPremium) {
  const done={ premium_days: 0, items: [], badge: null, institution: null };
  if (rewards.premium_days) {
    grantPremium(w.user_id, rewards.premium_days);
    done.premium_days=rewards.premium_days;
  }
  for (const id of rewards.items) {
    grantItem(w.user_id, id, 'reward');
    done.items.push(id);
  }
  if (rewards.badge) {
    const until=iso(Date.now()+rewards.badge.days*864e5);
    run(
      'UPDATE users SET badge_label=?, badge_icon=?, badge_until=? WHERE id=?',
      rewards.badge.label,
      rewards.badge.icon,
      until,
      w.user_id,
    );
    done.badge={ ...rewards.badge, until };
  }
  if (
    rewards.institution_change&&
    w.new_college_id&&
    get("SELECT 1 FROM colleges WHERE id=? AND status='approved'", w.new_college_id)
  ) {
    run('UPDATE users SET college_id=? WHERE id=?', w.new_college_id, w.user_id);
    done.institution=w.new_college_id;
  }
  return done;
}

export function challengeRoutes(grantPremium) {
  const r=Router();

  r.get('/me', requireUser, (req, res) =>
    res.json(
      all(
        `SELECT w.id, w.place, w.status, w.note, w.submitted_at, w.new_college_id, c.title, c.description, c.rewards
      FROM challenge_winners w JOIN challenges c ON c.id=w.challenge_id WHERE w.user_id=? ORDER BY w.id DESC`,
        req.user.id,
      ).map((x) => ({ ...x, rewards: JSON.parse(x.rewards) })),
    ),
  );
  r.post('/me/:wid/proof', requireUser, (req, res) => {
    const w=get(
      'SELECT * FROM challenge_winners WHERE id=? AND user_id=?',
      +req.params.wid,
      req.user.id,
    );
    if (!w) return res.status(404).json({ error: 'Not found.' });
    if (!['awaiting_proof', 'rejected'].includes(w.status))
      return res.status(409).json({ error: 'Your proof is already under review or verified.' });
    const m=/^data:[\w/+.-]+;base64,(.+)$/.exec(req.body?.dataUrl||'');
    if (!m) return res.status(400).json({ error: 'Upload a PDF, PNG or JPEG file.' });
    const buf=Buffer.from(m[1], 'base64'),
      type=sniff(buf);
    if (!type) return res.status(400).json({ error: 'Upload a PDF, PNG or JPEG file.' });
    if (buf.length>3*1024*1024)
      return res.status(413).json({ error: 'Files must be under 3 MB.' });
    const c=get('SELECT rewards FROM challenges WHERE id=?', w.challenge_id);
    const college=
      req.body?.college_id&&JSON.parse(c.rewards).institution_change
        ? (get("SELECT id FROM colleges WHERE id=? AND status='approved'",+req.body.college_id)
            ?.id??null)
        : null;
    deleteProof(w);
    const name=`proof-${w.id}-${randomBytes(8).toString('hex')}.${type}`;
    writeFileSync(join(PRIVATE, name), buf);
    run(
      "UPDATE challenge_winners SET status='in_review', proof_file=?, proof_type=?, submitted_at=?, note=NULL, new_college_id=? WHERE id=?",
      name,
      type,
      iso(),
      college,
      w.id,
    );
    res.json({ ok: true, status: 'in_review' });
  });

  const admin=Router();
  admin.use((req, res, next) => requireAdmin(req, res, next));
  admin.get('/', (req, res) =>
    res.json({
      challenges: all('SELECT * FROM challenges ORDER BY id DESC').map((c) => ({
        ...c,
        rewards: JSON.parse(c.rewards),
        winners: all(
          `SELECT w.id, w.place, w.status, w.note, w.submitted_at, w.proof_type, w.new_college_id, w.rewards_granted, u.id user_id, u.name, u.email, col.name new_college
        FROM challenge_winners w JOIN users u ON u.id=w.user_id LEFT JOIN colleges col ON col.id=w.new_college_id WHERE w.challenge_id=? ORDER BY w.place`,
          c.id,
        ),
      })),
      items: all('SELECT id, name FROM store_items WHERE active=1 ORDER BY ord'),
    }),
  );
  admin.post('/', (req, res) => {
    const title=String(req.body?.title||'')
      .trim()
      .slice(0, 100);
    if (title.length<3) return res.status(400).json({ error: 'Give the challenge a title.' });
    const x=run(
      'INSERT INTO challenges (title, description, starts_on, ends_on, rewards) VALUES (?,?,?,?,?)',
      title,
      String(req.body?.description||'').slice(0, 1000),
      String(req.body?.starts_on||'').slice(0, 10)||null,
      String(req.body?.ends_on||'').slice(0, 10)||null,
      JSON.stringify(cleanRewards(req.body?.rewards)),
    );
    res.json({ id: Number(x.lastInsertRowid) });
  });
  admin.put('/:id', (req, res) => {
    const c=get('SELECT * FROM challenges WHERE id=?',+req.params.id);
    if (!c) return res.status(404).json({ error: 'Not found.' });
    run(
      'UPDATE challenges SET title=?, description=?, rewards=?, status=? WHERE id=?',
      String(req.body?.title||c.title).slice(0, 100),
      String(req.body?.description??c.description).slice(0, 1000),
      JSON.stringify(cleanRewards(req.body?.rewards??JSON.parse(c.rewards))),
      req.body?.status==='closed' ? 'closed' : 'open',
      c.id,
    );
    res.json({ ok: true });
  });
  admin.post('/:id/winners', async (req, res) => {
    const c=get('SELECT * FROM challenges WHERE id=?',+req.params.id);
    const u=get(
      'SELECT id, email, name FROM users WHERE email=?',
      String(req.body?.email||'')
        .trim()
        .toLowerCase(),
    );
    if (!c||!u)
      return res
        .status(404)
        .json({ error: c ? 'No account with that email.' : 'Challenge not found.' });
    const place=Math.min(Math.max(parseInt(req.body?.place)||1, 1), 100);
    run(
      'INSERT INTO challenge_winners (challenge_id, user_id, place) VALUES (?,?,?) ON CONFLICT (challenge_id, user_id) DO UPDATE SET place=excluded.place',
      c.id,
      u.id,
      place,
    );
    const m=actionEmail(
      `You placed #${place} in ${c.title}!`,
      'Congratulations! To receive your rewards, verify your identity with a student ID or institution document. The file is seen only by our admins and deleted after review.',
      'Claim your rewards',
      `${appUrl()}/challenges`,
    );
    sendMail({ to: u.email, subject: `You won in ${c.title}`, ...m }).catch(() => {});
    res.json({ ok: true });
  });
  admin.delete('/winners/:wid', (req, res) => {
    const w=get('SELECT * FROM challenge_winners WHERE id=?',+req.params.wid);
    if (!w) return res.status(404).json({ error: 'Not found.' });
    deleteProof(w);
    run('DELETE FROM challenge_winners WHERE id=?', w.id);
    res.json({ ok: true });
  });

  admin.get('/winners/:wid/proof', (req, res) => {
    const w=get('SELECT * FROM challenge_winners WHERE id=?',+req.params.wid);
    if (!w?.proof_file||!existsSync(join(PRIVATE, w.proof_file)))
      return res.status(404).json({ error: 'No proof on file.' });
    res.set({
      'Content-Type': { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' }[w.proof_type],
      'Content-Disposition': `attachment; filename="winner-${w.id}-proof.${w.proof_type}"`,
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(readFileSync(join(PRIVATE, w.proof_file)));
  });

  admin.post('/winners/:wid/review', (req, res) => {
    const w=get('SELECT * FROM challenge_winners WHERE id=?',+req.params.wid);
    if (!w) return res.status(404).json({ error: 'Not found.' });
    const approve=req.body?.approve===true,
      note=String(req.body?.note||'').slice(0, 300)||null;

    const moved=run(
      `UPDATE challenge_winners SET status=?, reviewed_at=?, reviewer_id=?, note=? WHERE id=? AND status='in_review'`,
      approve ? 'verified' : 'rejected',
      iso(),
      req.user.id,
      note,
      w.id,
    ).changes;
    if (!moved) return res.status(409).json({ error: 'This entry is not waiting for review.' });
    deleteProof(w);
    run('UPDATE challenge_winners SET proof_file=NULL WHERE id=?', w.id);
    let granted=null;
    if (approve) {
      granted=grantRewards(
        w,
        JSON.parse(get('SELECT rewards FROM challenges WHERE id=?', w.challenge_id).rewards),
        grantPremium,
      );
      run(
        'UPDATE challenge_winners SET rewards_granted=? WHERE id=?',
        JSON.stringify(granted),
        w.id,
      );
    }
    const u=get('SELECT email FROM users WHERE id=?', w.user_id);
    const m=approve
      ? actionEmail(
          'You are verified!',
          'Your rewards are on your account now. Enjoy your badge!',
          'Open DSA Expedition',
          appUrl(),
        )
      : actionEmail(
          'We could not verify your proof',
          `${note||'The document was not clear enough.'} You can upload a new one.`,
          'Upload again',
          `${appUrl()}/challenges`,
        );
    sendMail({
      to: u.email,
      subject: approve ? 'Your challenge rewards are ready' : 'Please upload your proof again',
      ...m,
    }).catch(() => {});
    res.json({ ok: true, granted });
  });

  admin.post('/badge/revoke', (req, res) => {
    run('UPDATE users SET badge_until=NULL WHERE id=?',+req.body?.user_id);
    res.json({ ok: true });
  });

  return { challenges: r, challengesAdmin: admin };
}
