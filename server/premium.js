import express, { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db, prep } from './db.js';
import { requireUser, requireAdmin } from './auth.js';
import { getItem, grantItem, unlockedItems } from './store.js';
import { grantAiPlus } from './ai.js';
import { sharingSuspects, traceLeak } from './guard.js';
import { checkCoupon, listCoupons, saveCoupon, setCouponActive, useCoupon } from './coupons.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const env=(k, d='') => (process.env[k]||d).trim();

for (const col of ["plan TEXT DEFAULT 'free'", 'premium_until TEXT']) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}
try {
  db.exec('ALTER TABLE content.questions ADD COLUMN premium INTEGER DEFAULT 0');
} catch {}
db.exec(`CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL DEFAULT 'razorpay',
  order_id TEXT UNIQUE NOT NULL, payment_id TEXT, plan TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created', created_at TEXT DEFAULT CURRENT_TIMESTAMP, paid_at TEXT
)`);

export const PLANS={
  monthly: { label: 'Monthly', days: 30, amount:+env('PREMIUM_MONTHLY_PAISE', '20000') },
  placement: {
    label: 'Placement Pass',
    days: 90,
    amount:+env('PLACEMENT_PAISE', '29900'),
    once: true,
  },
  yearly: { label: 'Yearly', days: 365, amount:+env('PREMIUM_YEARLY_PAISE', '199900') },
};

export const ADDONS={
  ai_plus: { label: 'AI Plus', days: 30, amount:+env('AI_PLUS_PAISE', '9900') },
};
const keyId=() => env('RAZORPAY_KEY_ID'),
  keySecret=() => env('RAZORPAY_KEY_SECRET');
const configured=() => !!(keyId()&&keySecret());
const now=() => new Date().toISOString().slice(0, 19).replace('T', ' ');

export const isPremium=(u) =>
  !!u&&(u.role==='admin'||(!!u.premium_until&&u.premium_until>now()));

export function grant(userId, days) {
  const u=get('SELECT premium_until FROM users WHERE id=?', userId);
  const from=
    u?.premium_until&&u.premium_until>now()
      ? new Date(u.premium_until.replace(' ', 'T')+'Z')
      : new Date();
  const until=new Date(from.getTime()+days*864e5)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ');
  run("UPDATE users SET plan='premium', premium_until=? WHERE id=?", until, userId);
  return until;
}

db.exec(`CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, event TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS payments_payment_id ON payments(payment_id) WHERE payment_id IS NOT NULL;`);
try {
  db.exec('ALTER TABLE payments ADD COLUMN refunded_at TEXT');
} catch {}
try {
  db.exec('ALTER TABLE payments ADD COLUMN coupon TEXT');
} catch {}

function settle(orderId, paymentId, paid=null) {
  const p=get('SELECT * FROM payments WHERE order_id=?', orderId);
  if (!p) return null;
  if (p.status==='paid'||p.status==='refunded')
    return get('SELECT premium_until FROM users WHERE id=?', p.user_id).premium_until;
  if (paid&&(+paid.amount!==p.amount||String(paid.currency).toUpperCase()!==p.currency)) {
    run("UPDATE payments SET status='mismatch' WHERE id=? AND status='created'", p.id);
    console.error('payment amount mismatch', orderId, paid.amount, p.amount);
    return null;
  }

  let changed=0;
  try {
    changed=run(
      "UPDATE payments SET status='paid', payment_id=?, paid_at=datetime('now') WHERE id=? AND status NOT IN ('paid','refunded','mismatch')",
      paymentId,
      p.id,
    ).changes;
  } catch {
    console.error('payment id already used', paymentId);
    return null;
  }

  if (changed&&p.coupon) useCoupon(p.coupon, p.user_id);
  if (ADDONS[p.plan]) {
    if (changed) grantAiPlus(p.user_id, ADDONS[p.plan].days);
    return get('SELECT premium_until FROM users WHERE id=?', p.user_id).premium_until;
  }
  if (p.plan.startsWith('item:')) {
    if (changed) grantItem(p.user_id, p.plan.slice(5));
    return get('SELECT premium_until FROM users WHERE id=?', p.user_id).premium_until;
  }
  return changed
    ? grant(p.user_id, PLANS[p.plan]?.days||30)
    : get('SELECT premium_until FROM users WHERE id=?', p.user_id).premium_until;
}
const safeEqual=(a, b) => {
  const x=Buffer.from(a||''),
    y=Buffer.from(b||'');
  return x.length===y.length&&timingSafeEqual(x, y);
};

export const premium=Router();

const usedOnce=(uid) =>
  all("SELECT DISTINCT plan FROM payments WHERE user_id=? AND status='paid'", uid)
    .map((r) => r.plan)
    .filter((p) => PLANS[p]?.once);

premium.get('/status', requireUser, (req, res) =>
  res.json({
    configured: configured(),
    keyId: configured() ? keyId() : null,
    mode: keyId().startsWith('rzp_live_') ? 'live' : 'test',
    plans: Object.entries(PLANS).map(([id, p]) => ({ id, ...p })),
    addons: Object.entries(ADDONS).map(([id, p]) => ({ id, ...p })),
    me: {
      premium: isPremium(req.user),
      premium_until: req.user.premium_until||null,
      used: usedOnce(req.user.id),
    },
  }),
);

async function createOrder(req, res, { plan, amount, label, coupon=null }) {
  if (!configured()) return res.status(503).json({ error: 'Payments are not switched on yet.' });
  const recent=get(
    "SELECT order_id, amount, currency FROM payments WHERE user_id=? AND plan=? AND status='created' AND amount=? AND COALESCE(coupon,'')=? AND created_at > datetime('now','-15 minutes') ORDER BY id DESC LIMIT 1",
    req.user.id,
    plan,
    amount,
    coupon||'',
  );
  if (recent)
    return res.json({
      order_id: recent.order_id,
      amount: recent.amount,
      currency: recent.currency,
      key_id: keyId(),
      name: req.user.name,
      email: req.user.email,
      label,
    });
  try {
    const r=await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'content-type': 'application/json',
        authorization: 'Basic '+Buffer.from(`${keyId()}:${keySecret()}`).toString('base64'),
      },
      body: JSON.stringify({
        amount,
        currency: 'INR',
        receipt: `u${req.user.id}-${Date.now()}`,
        notes: { user_id: String(req.user.id), plan },
      }),
    });
    const o=await r.json();
    if (!r.ok) {
      console.error('razorpay order failed', r.status, o?.error?.description);
      return res.status(502).json({ error: 'Could not start the payment. Try again.' });
    }
    run(
      'INSERT INTO payments (user_id, order_id, plan, amount, currency, coupon) VALUES (?,?,?,?,?,?)',
      req.user.id,
      o.id,
      plan,
      o.amount,
      o.currency,
      coupon,
    );
    res.json({
      order_id: o.id,
      amount: o.amount,
      currency: o.currency,
      key_id: keyId(),
      name: req.user.name,
      email: req.user.email,
      label,
    });
  } catch {
    res.status(502).json({ error: 'Could not reach the payment provider.' });
  }
}
premium.post('/order', requireUser, (req, res) => {
  const plan=PLANS[req.body?.plan]||ADDONS[req.body?.plan] ? req.body.plan : null;
  if (!plan) return res.status(400).json({ error: 'Choose a plan.' });
  const p=PLANS[plan]||ADDONS[plan];
  if (p.once&&usedOnce(req.user.id).includes(plan))
    return res.status(409).json({ error: `The ${p.label} can be bought once per account.` });
  let amount=p.amount,
    coupon=null;
  if (PLANS[plan]&&req.body?.coupon) {
    const c=checkCoupon(req.user.id, req.body.coupon);
    if (c.error) return res.status(400).json(c);
    if (c.coupon.kind!=='percent')
      return res.status(400).json({ error: 'That code gives free days. Redeem it instead.' });
    coupon=c.coupon.code;
    amount=Math.max(100, Math.round((p.amount*(100-c.coupon.value))/100));
  }
  return createOrder(req, res, {
    plan,
    amount,
    coupon,
    label: PLANS[plan] ? `Premium · ${p.label}` : p.label,
  });
});
premium.post('/coupon', requireUser, (req, res) => {
  const c=checkCoupon(req.user.id, req.body?.code);
  if (c.error) return res.status(400).json(c);
  const { code, kind, value }=c.coupon;
  if (kind==='percent') return res.json({ code, kind, value });
  if (!req.user.email_verified)
    return res.status(403).json({ error: 'Confirm your email first, then redeem the code.' });
  if (!useCoupon(code, req.user.id))
    return res.status(409).json({ error: 'You have already used that code.' });
  res.json({
    code,
    kind,
    value,
    premium_until: grant(req.user.id, value),
    unlocked: unlockedItems(get('SELECT * FROM users WHERE id=?', req.user.id)),
  });
});
premium.post('/order-item', requireUser, (req, res) => {
  const item=getItem(req.body?.item);
  if (!item||!item.active) return res.status(404).json({ error: 'That item is not available.' });
  if (unlockedItems(req.user).some((id) => id==='*'||id===item.id))
    return res.status(409).json({ error: 'You already have this.' });
  if (item.price<100) return res.status(400).json({ error: 'This item is not for sale.' });
  return createOrder(req, res, { plan: `item:${item.id}`, amount: item.price, label: item.name });
});

premium.post('/verify', requireUser, (req, res) => {
  const {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: sig,
  }=req.body||{};
  if (!configured()||!orderId||!paymentId||!sig)
    return res.status(400).json({ error: 'Missing payment details.' });
  const expected=createHmac('sha256', keySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  if (!safeEqual(expected, sig))
    return res.status(400).json({ error: 'Payment could not be verified.' });
  if (!get('SELECT 1 FROM payments WHERE order_id=? AND user_id=?', orderId, req.user.id))
    return res.status(404).json({ error: 'Unknown order.' });
  res.json({
    premium_until: settle(orderId, paymentId),
    unlocked: unlockedItems(get('SELECT * FROM users WHERE id=?', req.user.id)),
  });
});

export const premiumWebhook=[
  express.raw({ type: '*/*', limit: '1mb' }),
  (req, res) => {
    const secret=env('RAZORPAY_WEBHOOK_SECRET');
    if (!secret) return res.status(503).end();
    const expected=createHmac('sha256', secret).update(req.body).digest('hex');
    if (!safeEqual(expected, req.get('x-razorpay-signature'))) return res.status(400).end();
    let evt;
    try {
      evt=JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).end();
    }
    const pay=evt?.payload?.payment?.entity;

    const eventId=req.get('x-razorpay-event-id');
    if (
      eventId&&
      !run(
        'INSERT OR IGNORE INTO webhook_events (id, event) VALUES (?,?)',
        String(eventId).slice(0, 80),
        String(evt.event||'').slice(0, 40),
      ).changes
    )
      return res.json({ ok: true, duplicate: true });
    if ((evt.event==='payment.captured'||evt.event==='order.paid')&&pay?.order_id)
      settle(pay.order_id, pay.id, { amount: pay.amount, currency: pay.currency });
    if (evt.event==='payment.failed'&&pay?.order_id)
      run(
        "UPDATE payments SET status='failed' WHERE order_id=? AND status='created'",
        pay.order_id,
      );
    if (
      (evt.event==='refund.processed'||evt.event==='payment.refunded')&&
      (pay?.order_id||evt?.payload?.refund?.entity?.payment_id)
    )
      refund(pay?.order_id, evt?.payload?.refund?.entity?.payment_id||pay?.id);
    res.json({ ok: true });
  },
];

function refund(orderId, paymentId) {
  const p=orderId
    ? get('SELECT * FROM payments WHERE order_id=?', orderId)
    : get('SELECT * FROM payments WHERE payment_id=?', paymentId);
  if (
    !p||
    !run(
      "UPDATE payments SET status='refunded', refunded_at=datetime('now') WHERE id=? AND status='paid'",
      p.id,
    ).changes
  )
    return;
  const shift=(col, days) => {
    const u=get(`SELECT ${col} v FROM users WHERE id=?`, p.user_id);
    if (!u?.v) return;
    const t=new Date(new Date(u.v.replace(' ', 'T')+'Z').getTime()-days*864e5);
    run(
      `UPDATE users SET ${col}=? WHERE id=?`,
      t.toISOString().slice(0, 19).replace('T', ' '),
      p.user_id,
    );
  };
  if (p.plan.startsWith('item:'))
    run(
      "DELETE FROM user_items WHERE user_id=? AND item_id=? AND source='purchase'",
      p.user_id,
      p.plan.slice(5),
    );
  else if (ADDONS[p.plan]) shift('ai_plus_until', ADDONS[p.plan].days);
  else if (PLANS[p.plan]) shift('premium_until', PLANS[p.plan].days);
}

export const premiumAdmin=Router();
premiumAdmin.use(requireAdmin);
premiumAdmin.get('/', (req, res) =>
  res.json({
    configured: configured(),
    members: all(
      `SELECT id, name, email, premium_until FROM users WHERE premium_until > ? ORDER BY premium_until DESC LIMIT 200`,
      now(),
    ),
    payments: all(
      `SELECT p.*, u.name, u.email FROM payments p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC LIMIT 100`,
    ),
    sharing: sharingSuspects(),
    coupons: listCoupons(),
  }),
);
premiumAdmin.post('/coupons', (req, res) => {
  const r=saveCoupon(req.body);
  res.status(r.error ? 400 : 200).json(r);
});
premiumAdmin.patch('/coupons/:code', (req, res) =>
  setCouponActive(req.params.code, req.body?.active)
    ? res.json({ ok: true })
    : res.status(404).json({ error: 'No such code.' }),
);

premiumAdmin.post('/trace', (req, res) => {
  const ids=traceLeak(String(req.body?.text||'').slice(0, 200000));
  res.json({
    accounts: ids
      .map((id) => get('SELECT id, name, email FROM users WHERE id=?', id))
      .filter(Boolean),
  });
});
premiumAdmin.post('/grant', (req, res) => {
  const u=get(
    'SELECT id FROM users WHERE email=?',
    String(req.body?.email||'')
      .trim()
      .toLowerCase(),
  );
  const days=Math.min(Math.max(parseInt(req.body?.days)||0,-3650), 3650);
  if (!u) return res.status(404).json({ error: 'No account with that email.' });
  if (days<=0) {
    run("UPDATE users SET plan='free', premium_until=NULL WHERE id=?", u.id);
    return res.json({ premium_until: null });
  }
  res.json({ premium_until: grant(u.id, days) });
});
