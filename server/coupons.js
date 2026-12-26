import { db, prep } from './db.js';

const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);

db.exec(`CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('percent','days')), value INTEGER NOT NULL, max_uses INTEGER NOT NULL DEFAULT 0,
  expires_on TEXT, active INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS coupon_uses (
  code TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (code, user_id)
);`);

export const cleanCode=(v) =>
  String(v||'')
    .trim()
    .toUpperCase()
    .slice(0, 24);

export function checkCoupon(userId, raw) {
  const code=cleanCode(raw);
  const c=code&&get('SELECT * FROM coupons WHERE code=?', code);
  if (!c||!c.active) return { error: 'That code is not valid.' };
  if (c.expires_on&&c.expires_on<new Date().toISOString().slice(0, 10))
    return { error: 'That code has expired.' };
  if (get('SELECT 1 FROM coupon_uses WHERE code=? AND user_id=?', code, userId))
    return { error: 'You have already used that code.' };
  if (c.max_uses&&get('SELECT COUNT(*) n FROM coupon_uses WHERE code=?', code).n>=c.max_uses)
    return { error: 'That code has been fully used.' };
  return { coupon: c };
}

export const useCoupon=(code, userId) =>
  run('INSERT OR IGNORE INTO coupon_uses (code, user_id) VALUES (?,?)', code, userId).changes===1;

export const listCoupons=() =>
  prep(
    'SELECT c.*, (SELECT COUNT(*) FROM coupon_uses u WHERE u.code=c.code) uses FROM coupons c ORDER BY c.created_at DESC',
  ).all();

export function saveCoupon(b) {
  const code=cleanCode(b?.code);
  const kind=b?.kind==='days' ? 'days' : 'percent';
  const value=parseInt(b?.value),
    max=parseInt(b?.max_uses)||0;
  if (!/^[A-Z0-9-]{4,24}$/.test(code))
    return { error: 'Use 4 to 24 letters, numbers or dashes for the code.' };
  if (kind==='percent'&&!(value>=1&&value<=90))
    return { error: 'A discount must be between 1 and 90 percent.' };
  if (kind==='days'&&!(value>=1&&value<=90))
    return { error: 'Free days must be between 1 and 90.' };
  if (kind==='days'&&max<1) return { error: 'A free-days code needs a limit on uses.' };
  const expires=/^\d{4}-\d{2}-\d{2}$/.test(b?.expires_on||'') ? b.expires_on : null;
  const added=run(
    'INSERT OR IGNORE INTO coupons (code, kind, value, max_uses, expires_on, note) VALUES (?,?,?,?,?,?)',
    code,
    kind,
    value,
    Math.max(0, max),
    expires,
    String(b?.note||'').slice(0, 80),
  ).changes;
  return added ? { code } : { error: 'That code already exists.' };
}

export const setCouponActive=(code, active) =>
  run('UPDATE coupons SET active=? WHERE code=?', active ? 1 : 0, cleanCode(code)).changes===1;
