import { createHmac } from 'node:crypto';
import { db, prep } from './db.js';

const ZERO='​',
  ONE='‌',
  MARK='⁠';
const SECRET=process.env.JWT_SECRET||'dev-only-secret-change-me';
const day=() => new Date().toISOString().slice(0, 10);

db.exec(`
CREATE TABLE IF NOT EXISTS question_views (user_id INTEGER NOT NULL, day TEXT NOT NULL, question_id INTEGER NOT NULL, PRIMARY KEY (user_id, day, question_id));
CREATE TABLE IF NOT EXISTS network_seen (user_id INTEGER NOT NULL, day TEXT NOT NULL, net TEXT NOT NULL, PRIMARY KEY (user_id, day, net));`);

const encode=(uid) => {
  const check=(uid*2654435761)>>>26;
  const bits=
    (uid>>>0).toString(2).padStart(24, '0').slice(-24)+check.toString(2).padStart(6, '0');
  return MARK+[...bits].map((b) => (b==='1' ? ONE : ZERO)).join('')+MARK;
};

export function watermark(text, uid) {
  if (!text||typeof text!=='string') return text;
  const mark=encode(uid),
    i=text.search(/[.!?]\s/);
  return i<0 ? text+mark : text.slice(0, i+1)+mark+text.slice(i+1);
}

export function traceLeak(text) {
  const out=new Set();
  for (const m of String(text||'').matchAll(
    new RegExp(`${MARK}([${ZERO}${ONE}]{30})${MARK}`, 'g'),
  )) {
    const bits=[...m[1]].map((c) => (c===ONE ? '1' : '0')).join('');
    const uid=parseInt(bits.slice(0, 24), 2),
      check=parseInt(bits.slice(24), 2);
    if ((uid*2654435761)>>>26===check) out.add(uid);
  }
  return [...out];
}

export const DAILY_QUESTION_LIMIT=+(process.env.DAILY_QUESTION_LIMIT||300);

export function allowView(user, questionId) {
  if (user.role==='admin') return true;
  const seen=prep('SELECT 1 FROM question_views WHERE user_id=? AND day=? AND question_id=?').get(
    user.id,
    day(),
    questionId,
  );
  if (seen) return true;
  const n=prep('SELECT COUNT(*) n FROM question_views WHERE user_id=? AND day=?').get(
    user.id,
    day(),
  ).n;
  if (n>=DAILY_QUESTION_LIMIT) return false;
  prep('INSERT OR IGNORE INTO question_views (user_id, day, question_id) VALUES (?,?,?)').run(
    user.id,
    day(),
    questionId,
  );
  return true;
}

export function noteNetwork(user, ip, premium) {
  if (!premium||!ip) return;
  const v4=ip.replace(/^::ffff:/, '');
  const prefix=/^\d+\.\d+\.\d+\.\d+$/.test(v4)
    ? v4.split('.').slice(0, 3).join('.')
    : ip.split(':').slice(0, 3).join(':');
  const net=createHmac('sha256', SECRET).update(prefix).digest('hex').slice(0, 16);
  prep('INSERT OR IGNORE INTO network_seen (user_id, day, net) VALUES (?,?,?)').run(
    user.id,
    day(),
    net,
  );
}

export const sharingSuspects=(min=6) =>
  prep(`SELECT u.id, u.name, u.email, COUNT(DISTINCT n.net) networks FROM network_seen n JOIN users u ON u.id=n.user_id
  WHERE n.day >= date('now','-7 days') GROUP BY n.user_id HAVING networks >= ? ORDER BY networks DESC LIMIT 50`).all(
    min,
  );

prep("DELETE FROM question_views WHERE day < date('now','-3 days')").run();
prep("DELETE FROM network_seen WHERE day < date('now','-30 days')").run();
