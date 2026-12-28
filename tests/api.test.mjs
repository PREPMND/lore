// End-to-end API tests: start the real server in production mode on throwaway databases, then exercise
// auth, access control, Premium gating, payments, the feed limit, uploads and the security hardening.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { PATTERNS, matchGuess } from '../server/patterns.js';

const dir = mkdtempSync(join(tmpdir(), 'dsa-test-'));
const PORT = 4300 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const KEY_SECRET = 'test_key_secret', HOOK_SECRET = 'test_hook_secret', JWT_SECRET = 'x'.repeat(48);
const env = {
  ...process.env, NODE_ENV: 'production', PORT: String(PORT), JWT_SECRET,
  AUTH_RATE_LIMIT: '90', CONTESTS_FETCH: '0', PRIVATE_DIR: join(dir, 'private'), DAILY_QUESTION_LIMIT: '5', USER_DB_PATH: join(dir, 'users.db'), CONTENT_DB_PATH: join(dir, 'content.db'), ADMIN_EMAILS: 'admin@test.local', OWNER_KEY: 'owner-key-for-tests', SNAPSHOT_TOKEN: 'snapshot-token-for-the-tests-0123',
  RAZORPAY_KEY_ID: 'rzp_test_dummy', RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: HOOK_SECRET,
};
let server, serverLog = '';
/** Without SMTP the server prints emails; this returns the token from the latest link of a kind sent to `to`. */
const mailedToken = async (to, kind) => {
  for (let i = 0; i < 30; i++) {
    const m = [...serverLog.matchAll(new RegExp(`\\[mail\\] to=${to.replace(/[.]/g, '\\.')}[\\s\\S]*?/${kind}\\?token=([0-9a-f]+)`, 'g'))].pop();
    if (m) return m[1];
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`no ${kind} email for ${to}`);
};

before(async () => {
  server = spawn(process.execPath, [resolve('server/index.js')], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (d) => { serverLog += d; });
  for (let i = 0; i < 100; i++) {
    try { await fetch(`${BASE}/api/auth/me`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('server did not start');
});
after(() => { server?.kill(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may hold the WAL briefly */ } });

/** Tiny client that keeps its own session cookie. */
function client() {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', cookie, ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    const text = await r.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, body: json, headers: r.headers };
  };
  return { call, get cookie() { return cookie; }, set cookie(v) { cookie = v; } };
}
const sign = (s, secret) => createHmac('sha256', secret).update(s).digest('hex');
const contentDb = () => new DatabaseSync(env.CONTENT_DB_PATH);
const userDb = () => new DatabaseSync(env.USER_DB_PATH);

const learner = client(), admin = client(), other = client();

test('security headers are set on every response', async () => {
  const r = await learner.call('GET', '/api/auth/me');
  assert.equal(r.status, 401);
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-powered-by'), null);
  assert.ok(r.headers.get('strict-transport-security'));
});

test('registration validates input', async () => {
  const c = client();
  assert.equal((await c.call('POST', '/api/auth/register', { email: 'not-an-email', password: 'longenough' })).status, 400);
  assert.equal((await c.call('POST', '/api/auth/register', { email: 'a@b.co', password: 'short' })).status, 400);
  assert.equal((await c.call('POST', '/api/auth/register', { email: 'a@b.co', password: 'p'.repeat(201) })).status, 400);
});

test('in production the first account is not an admin; ADMIN_EMAILS are', async () => {
  const a = await learner.call('POST', '/api/auth/register', { email: 'learner@test.local', password: 'correct-horse', name: 'L'.repeat(500) });
  assert.equal(a.status, 200);
  assert.equal(a.body.role, 'learner');
  assert.equal(a.body.name.length, 60, 'names are capped');
  assert.equal(a.body.password_hash, undefined, 'password hash never leaves the server');
  const b = await admin.call('POST', '/api/auth/register', { email: 'admin@test.local', password: 'correct-horse' });
  assert.equal(b.body.role, 'admin');
  assert.equal((await other.call('POST', '/api/auth/register', { email: 'other@test.local', password: 'correct-horse' })).status, 200);
  assert.equal((await other.call('POST', '/api/auth/register', { email: 'other@test.local', password: 'correct-horse' })).status, 409);
});

test('session cookie is httpOnly, SameSite and Secure in production', async () => {
  const r = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'learner@test.local', password: 'correct-horse' }) });
  const c = r.headers.get('set-cookie');
  assert.match(c, /HttpOnly/i); assert.match(c, /SameSite=Lax/i); assert.match(c, /Secure/i);
});

test('login rejects wrong passwords and unknown emails the same way', async () => {
  const c = client();
  const a = await c.call('POST', '/api/auth/login', { email: 'learner@test.local', password: 'wrong-password' });
  const b = await c.call('POST', '/api/auth/login', { email: 'nobody@test.local', password: 'wrong-password' });
  assert.equal(a.status, 401); assert.equal(b.status, 401); assert.deepEqual(a.body, b.body);
});

test('forged or tampered sessions are rejected', async () => {
  const c = client();
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' + Buffer.from(JSON.stringify({ sub: 1 })).toString('base64url') + '.';
  c.cookie = `dsa_session=${none}`;
  assert.equal((await c.call('GET', '/api/auth/me')).status, 401);
  c.cookie = learner.cookie.replace(/.$/, (ch) => (ch === 'A' ? 'B' : 'A'));
  assert.equal((await c.call('GET', '/api/auth/me')).status, 401);
});

test('admin routes are closed to learners', async () => {
  assert.equal((await learner.call('GET', '/api/admin/questions')).status, 403);
  assert.equal((await learner.call('POST', '/api/admin/premium/grant', { email: 'learner@test.local', days: 365 })).status, 403);
  assert.equal((await admin.call('GET', '/api/admin/questions')).status, 200);
});

test('theme preference accepts only safe slugs', async () => {
  assert.equal((await learner.call('PATCH', '/api/auth/me', { theme: 'way' })).body.theme, 'way');
  assert.equal((await learner.call('PATCH', '/api/auth/me', { theme: '"><script>' })).body.theme, 'way');
});

test('question search is safe against SQL injection', async () => {
  const before = (await learner.call('GET', '/api/questions')).body;
  const r = await learner.call('GET', `/api/questions?q=${encodeURIComponent("' OR 1=1; DROP TABLE users; --")}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.items.length, 0);
  assert.equal((await learner.call('GET', '/api/auth/me')).status, 200, 'users table still there');
  assert.ok(before.items.length > 0);
});

test('Premium questions are gated on the server, and an admin grant unlocks them', async () => {
  const q = (await learner.call('GET', '/api/questions')).body.items[0];
  const db = contentDb(); db.prepare('UPDATE questions SET premium=1 WHERE id=?').run(q.id); db.close();
  const gated = await learner.call('GET', `/api/questions/${q.id}`);
  assert.equal(gated.status, 402);
  assert.equal(gated.body.question, undefined, 'no statement or scenarios leak');
  assert.ok((await admin.call('POST', '/api/admin/premium/grant', { email: 'learner@test.local', days: 30 })).body.premium_until);
  assert.equal((await learner.call('GET', `/api/questions/${q.id}`)).status, 200);
  const db2 = contentDb(); db2.prepare('UPDATE questions SET premium=0 WHERE id=?').run(q.id); db2.close();
});

test('payment verification needs a valid signature on the payer\'s own order, and settles once', async () => {
  const uid = (await other.call('GET', '/api/auth/me')).body.id;
  const db = userDb(); db.prepare("INSERT INTO payments (user_id, order_id, plan, amount) VALUES (?, 'order_T1', 'monthly', 20000)").run(uid); db.close();
  const pay = { razorpay_order_id: 'order_T1', razorpay_payment_id: 'pay_T1' };
  assert.equal((await other.call('POST', '/api/premium/verify', { ...pay, razorpay_signature: 'f'.repeat(64) })).status, 400);
  const sig = sign('order_T1|pay_T1', KEY_SECRET);
  assert.equal((await learner.call('POST', '/api/premium/verify', { ...pay, razorpay_signature: sig })).status, 404, 'someone else\'s order');
  const first = await other.call('POST', '/api/premium/verify', { ...pay, razorpay_signature: sig });
  assert.equal(first.status, 200); assert.ok(first.body.premium_until);
  const again = await other.call('POST', '/api/premium/verify', { ...pay, razorpay_signature: sig });
  assert.equal(again.body.premium_until, first.body.premium_until, 'replaying does not add more days');
});

test('the payment webhook checks its signature and is idempotent', async () => {
  const uid = (await learner.call('GET', '/api/auth/me')).body.id;
  const db = userDb(); db.prepare("INSERT INTO payments (user_id, order_id, plan, amount) VALUES (?, 'order_W1', 'monthly', 20000)").run(uid); db.close();
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_W1', order_id: 'order_W1', amount: 20000, currency: 'INR' } } } });
  const hook = (sig, b = body, eventId) => fetch(`${BASE}/api/premium/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': sig, ...(eventId ? { 'x-razorpay-event-id': eventId } : {}) }, body: b });
  const before = (await learner.call('GET', '/api/auth/me')).body.premium_until;
  assert.equal((await hook('bad')).status, 400);
  assert.equal((await hook(sign(body, HOOK_SECRET), body, 'evt_1')).status, 200);
  const until = (await learner.call('GET', '/api/auth/me')).body.premium_until;
  assert.notEqual(until, before, 'the webhook settled the order');
  assert.equal((await (await hook(sign(body, HOOK_SECRET), body, 'evt_1')).json()).duplicate, true, 'a repeated event id is ignored');
  await hook(sign(body, HOOK_SECRET), body, 'evt_2');
  assert.equal((await learner.call('GET', '/api/auth/me')).body.premium_until, until, 'settling twice adds nothing');
});

test('payments: a wrong amount never settles, and a refund takes back what it gave', async () => {
  const c = client();
  const u = (await c.call('POST', '/api/auth/register', { email: 'refund@test.local', password: 'correct-horse' })).body;
  const db = userDb();
  db.prepare("INSERT INTO payments (user_id, order_id, plan, amount) VALUES (?, 'order_M1', 'item:avatar:moon', 900)").run(u.id);
  db.prepare("INSERT INTO payments (user_id, order_id, plan, amount) VALUES (?, 'order_R1', 'item:avatar:ghost', 900)").run(u.id);
  db.close();
  const hook = (b, id) => fetch(`${BASE}/api/premium/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': sign(b, HOOK_SECRET), 'x-razorpay-event-id': id }, body: b });
  await hook(JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_M1', order_id: 'order_M1', amount: 1, currency: 'INR' } } } }), 'evt_m1');
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'moon' })).status, 402, 'underpaid order did not unlock');
  await hook(JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_R1', order_id: 'order_R1', amount: 900, currency: 'INR' } } } }), 'evt_r1');
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'ghost' })).status, 200);
  await hook(JSON.stringify({ event: 'refund.processed', payload: { refund: { entity: { payment_id: 'pay_R1' } } } }), 'evt_r2');
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'ghost' })).status, 402, 'refund revoked the item');
});

test('free feed time is capped per tick and per day', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'feed@test.local', password: 'correct-horse' });
  assert.equal((await c.call('POST', '/api/arena/feed/tick', { seconds: 100000 })).body.remaining, 1800 - 35);
  const db = userDb(); const u = db.prepare("SELECT id FROM users WHERE email='feed@test.local'").get();
  db.prepare("UPDATE feed_time SET seconds=1800 WHERE user_id=?").run(u.id); db.close();
  assert.equal((await c.call('GET', '/api/arena/feed')).status, 429);
});

test('users cannot read or change each other\'s collections and projects', async () => {
  const col = (await learner.call('POST', '/api/collections', { name: 'Mine' })).body.id;
  assert.equal((await other.call('GET', `/api/collections/${col}`)).status, 404);
  assert.equal((await other.call('PATCH', `/api/collections/${col}`, { name: 'Taken' })).status, 404);
  assert.equal((await other.call('DELETE', `/api/collections/${col}`)).status, 404);
  const p = (await learner.call('POST', '/api/arena/projects', { title: 'My project', repo_url: 'https://github.com/x/y' })).body.id;
  assert.equal((await other.call('PUT', `/api/arena/projects/${p}`, { title: 'Hijacked' })).status, 404);
  assert.equal((await other.call('DELETE', `/api/arena/projects/${p}`)).status, 404);
  assert.equal((await learner.call('POST', `/api/arena/projects/${p}/spark`)).status, 400, 'no self-sparks');
});

test('project links must be http(s), so javascript: URLs are refused', async () => {
  assert.equal((await learner.call('POST', '/api/arena/projects', { title: 'Bad link', demo_url: 'javascript:alert(1)' })).status, 400);
});

test('uploads accept images only and are served inert', async () => {
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
  assert.equal((await learner.call('POST', '/api/arena/upload', { dataUrl: svg })).status, 400);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const up = await learner.call('POST', '/api/arena/upload', { dataUrl: png });
  assert.equal(up.status, 200);
  const served = await fetch(BASE + up.body.url);
  assert.equal(served.status, 200);
  assert.match(served.headers.get('content-security-policy'), /sandbox/);
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
});

test('oversized JSON bodies are refused outside the upload routes', async () => {
  const r = await learner.call('POST', '/api/collections', { name: 'x', description: 'y'.repeat(2 * 1024 * 1024) });
  assert.equal(r.status, 413);
});

test('list limits cannot be bypassed with negative numbers', async () => {
  const r = await learner.call('GET', '/api/arena/projects?limit=-1');
  assert.equal(r.status, 200); assert.ok(r.body.length <= 100);
});

test('public certificate lookups expose only claimed certificates', async () => {
  assert.equal((await client().call('GET', '/api/arena/certificate/DEADBEEF00')).status, 404);
});


// ---------------------------------------------------------------- store: themes, packs, bundles
test('premium themes are locked for free users, even through the API', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'shopper@test.local', password: 'correct-horse' });
  const me = await c.call('PATCH', '/api/auth/me', { theme: 'arcane' });
  assert.notEqual(me.body.theme, 'arcane');
  const s = await c.call('GET', '/api/store');
  const archive = s.body.items.find((i) => i.id === 'theme:arcane');
  assert.ok(archive && !archive.unlocked && archive.price > 0);
});

test('buying an item unlocks exactly that item, once', async () => {
  const c = client();
  const u = (await c.call('POST', '/api/auth/register', { email: 'buyer@test.local', password: 'correct-horse' })).body;
  const db = userDb(); db.prepare("INSERT INTO payments (user_id, order_id, plan, amount) VALUES (?, 'order_S1', 'item:theme:arcane', 7900)").run(u.id); db.close();
  const r = await c.call('POST', '/api/premium/verify', { razorpay_order_id: 'order_S1', razorpay_payment_id: 'pay_S1', razorpay_signature: sign('order_S1|pay_S1', KEY_SECRET) });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.unlocked, ['theme:arcane']);
  assert.equal((await c.call('GET', '/api/auth/me')).body.plan, 'free', 'buying a theme is not Premium');
  assert.equal((await c.call('PATCH', '/api/auth/me', { theme: 'arcane' })).body.theme, 'arcane');
  assert.equal((await c.call('POST', '/api/premium/order-item', { item: 'theme:arcane' })).status, 409, 'cannot buy twice');
});

test('admins price items and build bundles; bundles unlock their contents and packs open their questions', async () => {
  assert.equal((await admin.call('POST', '/api/admin/store', { id: 'bad id', name: 'x', price_rupees: 10 })).status, 400);
  assert.equal((await admin.call('POST', '/api/admin/store', { id: 'bundle:one', name: 'One thing', price_rupees: 10, includes: ['theme:arcane'] })).status, 400);
  assert.equal((await learner.call('POST', '/api/admin/store', { id: 'pack:x', name: 'x', price_rupees: 10, includes: [1] })).status, 403);
  const q = (await admin.call('GET', '/api/questions')).body.items[1];
  const cdb = contentDb(); cdb.prepare('UPDATE questions SET premium=1 WHERE id=?').run(q.id); cdb.close();
  assert.equal((await admin.call('POST', '/api/admin/store', { id: 'pack:test', name: 'Test pack', price_rupees: 49, includes: [q.id] })).status, 200);
  const b = await admin.call('POST', '/api/admin/store', { id: 'bundle:starter', name: 'Starter', price_rupees: 99, includes: ['theme:arcane', 'pack:test'] });
  assert.equal(b.status, 200); assert.equal(b.body.price, 9900);
  assert.equal((await admin.call('PUT', '/api/admin/store/theme:arcane', { price_rupees: 59 })).body.price, 5900);

  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'bundle@test.local', password: 'correct-horse' });
  assert.equal((await c.call('GET', `/api/questions/${q.id}`)).status, 402);
  assert.equal((await admin.call('POST', '/api/admin/store/grant', { email: 'bundle@test.local', item: 'bundle:starter' })).status, 200);
  assert.equal((await c.call('GET', `/api/questions/${q.id}`)).status, 200, 'pack inside the bundle opens the question');
  assert.equal((await c.call('PATCH', '/api/auth/me', { theme: 'arcane' })).body.theme, 'arcane', 'theme inside the bundle unlocks');
  const listed = (await c.call('GET', '/api/store')).body.items.find((i) => i.id === 'bundle:starter');
  assert.equal(listed.worth, 5900 + 4900); assert.deepEqual(listed.contents.sort(), ['Arcanum', 'Test pack']);
  const db2 = contentDb(); db2.prepare('UPDATE questions SET premium=0 WHERE id=?').run(q.id); db2.close();
});

test('Premium members unlock every store item', async () => {
  const s = await learner.call('GET', '/api/store');
  assert.ok(s.body.premium);
  assert.ok(s.body.items.every((i) => i.unlocked));
  assert.deepEqual((await learner.call('GET', '/api/auth/me')).body.unlocked, ['*']);
});


// ---------------------------------------------------------------- revision scheduling
test("solving a question that is due counts as today's review and leaves the due list", async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'reviser@test.local', password: 'correct-horse' });
  const q = (await c.call('GET', '/api/questions')).body.items.find((x) => !x.premium);
  const path = `/api/questions/${q.id}/progress`;
  const first = await c.call('POST', path, { status: 'solved_independent' });
  assert.ok(first.body.revision_due > new Date().toISOString().slice(0, 10), 'first solve schedules a future review');
  await c.call('POST', path, { flag: true });
  assert.equal((await c.call('GET', '/api/revision')).body.due.length, 1);
  const again = await c.call('POST', path, { status: 'solved_hints' });
  assert.ok(again.body.revision_due > new Date().toISOString().slice(0, 10));
  assert.equal(again.body.revision_interval, 2, 'with hints counts as a struggle');
  assert.equal((await c.call('GET', '/api/revision')).body.due.length, 0, 'no longer due today');
  const h = await c.call('GET', '/api/revision/history?period=today');
  assert.equal(h.body.items.length, 1); assert.equal(h.body.items[0].outcome, 'struggled'); assert.equal(h.body.counts.struggled, 1);
  assert.equal((await c.call('GET', '/api/revision/history?outcome=clean')).body.items.length, 0);
  assert.equal((await c.call('GET', `/api/revision/history?q=${encodeURIComponent(q.title.slice(0, 4))}`)).body.items.length, 1);
  assert.equal((await other.call('GET', '/api/revision/history')).body.items.length, 0, 'history is private');
});

test('peeking at a solution brings the question back tomorrow', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'peeker@test.local', password: 'correct-horse' });
  const q = (await c.call('GET', '/api/questions')).body.items.find((x) => !x.premium);
  const r = await c.call('POST', `/api/questions/${q.id}/progress`, { status: 'viewed_solution' });
  assert.equal(r.body.revision_due, new Date(Date.now() + 864e5).toISOString().slice(0, 10));
});

// ---------------------------------------------------------------- email, AI, potions
test('new accounts verify their email with a single-use link', async () => {
  const c = client();
  const u = (await c.call('POST', '/api/auth/register', { email: 'verify@test.local', password: 'correct-horse' })).body;
  assert.equal(u.email_verified, 0);
  const token = await mailedToken('verify@test.local', 'verify');
  assert.equal((await client().call('POST', '/api/auth/verify', { token })).status, 200);
  assert.equal((await c.call('GET', '/api/auth/me')).body.email_verified, 1);
  assert.equal((await client().call('POST', '/api/auth/verify', { token })).status, 400, 'tokens are single-use');
  assert.equal((await client().call('POST', '/api/auth/verify', { token: 'f'.repeat(64) })).status, 400);
});

test('password reset: no account enumeration, single use, and it signs out old sessions', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'reset@test.local', password: 'old-password-1' });
  const anon = client();
  const a = await anon.call('POST', '/api/auth/forgot', { email: 'reset@test.local' });
  const b = await anon.call('POST', '/api/auth/forgot', { email: 'nobody-here@test.local' });
  assert.deepEqual(a.body, b.body, 'same reply whether or not the account exists');
  const token = await mailedToken('reset@test.local', 'reset');
  assert.equal((await anon.call('POST', '/api/auth/reset', { token, password: 'short' })).status, 400);
  assert.equal((await anon.call('POST', '/api/auth/reset', { token, password: 'new-password-2' })).status, 200);
  assert.equal((await c.call('GET', '/api/auth/me')).status, 401, 'the old session no longer works');
  assert.equal((await anon.call('POST', '/api/auth/reset', { token, password: 'new-password-3' })).status, 400, 'link is single-use');
  assert.equal((await client().call('POST', '/api/auth/login', { email: 'reset@test.local', password: 'new-password-2' })).status, 200);
});

test('AI scenarios: free accounts have no daily allowance, and the endpoint stays off without Cloudflare keys', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'ai@test.local', password: 'correct-horse' });
  const q = (await c.call('GET', '/api/ai/quota')).body;
  assert.equal(q.limit, 0); assert.equal(q.bonus, 0); assert.equal(q.configured, false);
  assert.equal((await c.call('POST', '/api/ai/scenario', { source: 'leetcode', slug: 'two-sum' })).status, 503);
  assert.equal((await learner.call('GET', '/api/ai/quota')).body.limit, 5, 'Premium gets 5 a day');
});

test('potions cannot be farmed: new or unverified accounts never get one, and forged tokens are refused', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'potion@test.local', password: 'correct-horse' });
  for (let i = 0; i < 5; i++) assert.deepEqual((await c.call('POST', '/api/ai/potion/roll')).body, {});
  assert.equal((await c.call('POST', '/api/ai/potion/claim', { token: 'a'.repeat(48) })).status, 410);
  assert.equal((await c.call('GET', '/api/ai/quota')).body.bonus, 0);
});

// ---------------------------------------------------------------- mock OAs, avatars
test('mock OAs hide the canonical problems until submitted, then weak self-reviews return to revision', async () => {
  const qs = (await admin.call('GET', '/api/admin/mocks')).body.questions;
  const withScenario = qs.find((q) => q.variants > 0) || qs[0];
  const m = await admin.call('POST', '/api/admin/mocks', { title: 'Test mock', minutes: 30, question_ids: [withScenario.id], status: 'published' });
  assert.equal(m.status, 200);
  const free = client(); await free.call('POST', '/api/auth/register', { email: 'mockfree@test.local', password: 'correct-horse' });
  assert.equal((await free.call('POST', `/api/mocks/${m.body.id}/start`)).status, 402);
  const a = (await learner.call('POST', `/api/mocks/${m.body.id}/start`)).body.id;
  const during = (await learner.call('GET', `/api/mocks/attempt/${a}`)).body;
  assert.equal(during.done, false);
  assert.equal(during.problems[0].canonical, undefined, 'canonical problem hidden during the mock');
  assert.equal((await other.call('GET', `/api/mocks/attempt/${a}`)).status, 404, 'attempts are private');
  assert.equal((await learner.call('POST', `/api/mocks/attempt/${a}/review`, { review: {} })).status, 409, 'no self-review before finishing');
  const after = (await learner.call('POST', `/api/mocks/attempt/${a}/submit`)).body;
  assert.equal(after.done, true); assert.ok(after.problems[0].canonical.title);
  const r = await learner.call('POST', `/api/mocks/attempt/${a}/review`, { review: { [withScenario.id]: { approach: 1, complexity: 2, edge: 1 } } });
  assert.equal(r.body.revision, 1);
});

test('premium avatars need Premium; unknown avatars are refused', async () => {
  const c = client(); await c.call('POST', '/api/auth/register', { email: 'avatar@test.local', password: 'correct-horse' });
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'fox' })).status, 200);
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'ghost' })).status, 402);
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: '<img src=x>' })).status, 400);
  assert.equal((await c.call('GET', '/api/sheets?topics=arrays')).status, 402, 'revision sheets are Premium');
});

test('custom mocks: chosen size, time and scenario count; free accounts are refused', async () => {
  const free = client(); await free.call('POST', '/api/auth/register', { email: 'custom-free@test.local', password: 'correct-horse' });
  assert.equal((await free.call('POST', '/api/mocks/custom', { count: 2, minutes: 30 })).status, 402);
  const a = (await learner.call('POST', '/api/mocks/custom', { count: 2, minutes: 30, scenarios: 0 })).body.id;
  const v = (await learner.call('GET', `/api/mocks/attempt/${a}`)).body;
  assert.equal(v.set.minutes, 30); assert.ok(v.problems.length >= 1 && v.problems.length <= 2);
  assert.ok(v.problems.every((p) => /^Problem \d$/.test(p.title) && !p.canonical), 'plain problems hide their titles too');
  assert.equal((await learner.call('POST', '/api/mocks/custom', { topic: 'no-such-region' })).status, 404);
});

test('avatars: uploads only for yourself, premium decorations need Premium', async () => {
  const c = client(); await c.call('POST', '/api/auth/register', { email: 'deco@test.local', password: 'correct-horse' });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAAABJRU5ErkJggg==';
  const up = await c.call('POST', '/api/avatar/upload', { dataUrl: png });
  assert.equal(up.status, 200); assert.match(up.body.avatar, /^img:\/uploads\/av-\d+-[0-9a-f]{8}\.png$/);
  assert.equal((await other.call('PUT', '/api/avatar', { avatar: up.body.avatar })).status, 400, "can't use someone else's picture");
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'img:https://evil.example/x.png' })).status, 400);
  assert.equal((await c.call('PUT', '/api/avatar', { deco: 'laurel' })).status, 200);
  assert.equal((await c.call('PUT', '/api/avatar', { deco: 'dragon' })).status, 402);
  assert.equal((await learner.call('PUT', '/api/avatar', { deco: 'dragon' })).body.avatar_deco, 'dragon');
});

test('lore intro settings are public to read and admin-only to change', async () => {
  const pub = (await client().call('GET', '/api/lore')).body;
  assert.equal(pub.title, 'LORE'); assert.ok(pub.facts.length >= 10);
  assert.equal((await learner.call('PUT', '/api/admin/lore', { ...pub, title: 'HACKED' })).status, 403);
  const saved = await admin.call('PUT', '/api/admin/lore', { ...pub, title: 'LORE', perPlay: 99, facts: [['1', 'a'], ['2', 'b']] });
  assert.equal(saved.status, 400, 'needs at least three facts');
  assert.equal((await admin.call('PUT', '/api/admin/lore', { ...pub, perPlay: 99 })).body.perPlay, 12, 'clamped');
});

// ---------------------------------------------------------------- anti-piracy, lifetime cosmetics
test('premium scenarios carry an invisible fingerprint that traces a leak back to the viewer', async () => {
  const qs = (await admin.call('GET', '/api/admin/mocks')).body.questions;
  const q = qs.find((x) => x.variants > 0) || qs[0];
  const cdb = contentDb(); cdb.prepare('UPDATE questions SET premium=1 WHERE id=?').run(q.id); cdb.close();
  const viewed = (await learner.call('GET', `/api/questions/${q.id}`)).body;
  const text = viewed.question.statement + (viewed.variants[0]?.scenario || '');
  assert.match(text, /⁠[​‌]{30}⁠/, 'fingerprint present');
  const me = (await learner.call('GET', '/api/auth/me')).body;
  const traced = await admin.call('POST', '/api/admin/premium/trace', { text: `copied: ${text}` });
  assert.deepEqual(traced.body.accounts.map((a) => a.id), [me.id]);
  assert.equal((await learner.call('POST', '/api/admin/premium/trace', { text })).status, 403);
  const db2 = contentDb(); db2.prepare('UPDATE questions SET premium=0 WHERE id=?').run(q.id); db2.close();
});

test('an account can only open so many different questions a day (scraping cap)', async () => {
  const c = client(); await c.call('POST', '/api/auth/register', { email: 'scraper@test.local', password: 'correct-horse' });
  const ids = (await c.call('GET', '/api/questions?limit=50')).body.items.filter((x) => !x.premium).map((x) => x.id);
  let blocked = false;
  for (const id of ids.slice(0, 7)) if ((await c.call('GET', `/api/questions/${id}`)).status === 429) { blocked = true; break; }
  assert.ok(blocked, 'expected a 429 after the daily cap (5 in tests)');
  assert.equal((await c.call('GET', `/api/questions/${ids[0]}`)).status, 200, 're-opening an already viewed question is fine');
});

test('private API responses are never cached', async () => {
  const r = await learner.call('GET', '/api/auth/me');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.headers.get('permissions-policy'), /camera=\(\)/);
});

test('buying one avatar unlocks only that avatar, for life', async () => {
  const c = client();
  const u = (await c.call('POST', '/api/auth/register', { email: 'cosmetic@test.local', password: 'correct-horse' })).body;
  const db = userDb(); db.prepare("INSERT INTO payments (user_id, order_id, plan, amount) VALUES (?, 'order_A1', 'item:avatar:ghost', 900)").run(u.id); db.close();
  await c.call('POST', '/api/premium/verify', { razorpay_order_id: 'order_A1', razorpay_payment_id: 'pay_A1', razorpay_signature: sign('order_A1|pay_A1', KEY_SECRET) });
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'ghost' })).status, 200);
  assert.equal((await c.call('PUT', '/api/avatar', { avatar: 'pumpkin' })).status, 402);
  assert.equal((await c.call('PUT', '/api/avatar', { deco: 'dragon' })).status, 402);
});

// ---------------------------------------------------------------- challenges, events, champions, LeetCode board
test('challenge winners verify with a private proof; approval grants rewards exactly once', async () => {
  const c = (await admin.call('POST', '/api/admin/challenges', { title: 'Test Sprint', rewards: { premium_days: 7, items: ['avatar:moon'], badge: { label: 'Sprint champ', icon: 'trophy', days: 7 }, institution_change: true } })).body.id;
  const w = client(); await w.call('POST', '/api/auth/register', { email: 'winner@test.local', password: 'correct-horse' });
  assert.equal((await admin.call('POST', `/api/admin/challenges/${c}/winners`, { email: 'winner@test.local', place: 1 })).status, 200);
  const mine = (await w.call('GET', '/api/challenges/me')).body[0];
  assert.equal(mine.status, 'awaiting_proof');
  const fake = 'data:application/pdf;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
  assert.equal((await w.call('POST', `/api/challenges/me/${mine.id}/proof`, { dataUrl: fake })).status, 400, 'file type checked from its bytes');
  const pdf = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n%test proof\n').toString('base64');
  assert.equal((await other.call('POST', `/api/challenges/me/${mine.id}/proof`, { dataUrl: pdf })).status, 404, "can't upload for someone else");
  assert.equal((await w.call('POST', `/api/challenges/me/${mine.id}/proof`, { dataUrl: pdf })).status, 200);
  assert.equal((await w.call('GET', `/api/admin/challenges/winners/${mine.id}/proof`)).status, 403, 'only admins can open proofs');
  const proof = await admin.call('GET', `/api/admin/challenges/winners/${mine.id}/proof`);
  assert.equal(proof.status, 200); assert.match(proof.headers.get('content-disposition'), /attachment/);
  assert.equal((await admin.call('POST', `/api/admin/challenges/winners/${mine.id}/review`, { approve: true })).status, 200);
  assert.equal((await admin.call('POST', `/api/admin/challenges/winners/${mine.id}/review`, { approve: true })).status, 409, 'approving twice does nothing');
  const me = (await w.call('GET', '/api/auth/me')).body;
  assert.equal(me.plan, 'premium'); assert.equal(me.badge_label, 'Sprint champ');
  assert.equal((await admin.call('GET', `/api/admin/challenges/winners/${mine.id}/proof`)).status, 404, 'proof deleted after review');
});

test('events go live only after approval; banners and links are validated', async () => {
  const c = client(); await c.call('POST', '/api/auth/register', { email: 'organizer@test.local', password: 'correct-horse' });
  assert.equal((await c.call('POST', '/api/events', { kind: 'hackathon', title: 'Bad link jam', link: 'javascript:alert(1)' })).status, 400);
  assert.equal((await c.call('POST', '/api/events', { kind: 'hackathon', title: 'Stolen banner', banner_url: '/uploads/p-1-deadbeef.png' })).status, 400);
  const e = (await c.call('POST', '/api/events', { kind: 'hackathon', title: 'Spring Hack', link: 'https://example.com' })).body;
  assert.equal(e.status, 'pending');
  assert.equal((await c.call('GET', '/api/events')).body.events.length, 0, 'not public before approval');
  assert.equal((await c.call('PATCH', `/api/admin/events/${e.id}`, { status: 'approved' })).status, 403);
  await admin.call('PATCH', `/api/admin/events/${e.id}`, { status: 'approved' });
  assert.equal((await c.call('GET', '/api/events')).body.events[0].title, 'Spring Hack');
  assert.equal((await other.call('PUT', `/api/events/${e.id}/results`, { results: 'me!' })).status, 404, 'only the organiser posts results');
});

test("the champions' room is closed to non-champions; the LeetCode board is opt-in", async () => {
  assert.equal((await other.call('GET', '/api/champions/chat')).status, 403);
  assert.equal((await other.call('POST', '/api/champions/chat', { body: 'hi' })).status, 403);
  const db = userDb(); db.prepare("UPDATE users SET lc_rating=1900, lc_solved=300, lc_contests=12 WHERE email='other@test.local'").run(); db.close();
  assert.equal((await other.call('GET', '/api/arena/leetcode')).body.rows.length, 0, 'not shown until opted in');
  await other.call('PATCH', '/api/auth/me', { lc_public: true });
  const row = (await learner.call('GET', '/api/arena/leetcode')).body.rows[0];
  assert.equal(row.rating, 1900); assert.equal(row.email, undefined); assert.equal(row.id, undefined, 'only name, guild and numbers');
});

test('admins are added and removed only with the owner key; the last admin stays', async () => {
  assert.equal((await learner.call('GET', '/api/admin/team')).status, 403, 'learners cannot see the team');
  assert.equal((await admin.call('POST', '/api/admin/team', { email: 'other@test.local', key: 'wrong-key-123' })).status, 403);
  assert.equal((await admin.call('POST', '/api/admin/team', { email: 'other@test.local', key: 'owner-key-for-tests' })).status, 200);
  const team = (await admin.call('GET', '/api/admin/team')).body;
  const o = team.admins.find((a) => a.email === 'other@test.local');
  assert.ok(o); assert.equal(team.log[0].action, 'promoted');
  assert.equal((await admin.call('DELETE', '/api/admin/team/' + o.id, { key: 'nope-nope-nope' })).status, 403);
  assert.equal((await admin.call('DELETE', '/api/admin/team/' + o.id, { key: 'owner-key-for-tests' })).status, 200);
  assert.equal((await other.call('GET', '/api/auth/me')).status, 401, 'removed admin is signed out');
  await other.call('POST', '/api/auth/login', { email: 'other@test.local', password: 'correct-horse' });
});

test('content.db holds no personal data; user tables live only in users.db', async () => {
  const c = contentDb();
  const tables = c.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map((t) => t.name);
  for (const t of tables) {
    const cols = c.prepare('PRAGMA table_info(' + JSON.stringify(t) + ')').all().map((x) => x.name);
    for (const bad of ['user_id', 'email', 'password_hash', 'organizer_id']) assert.ok(!cols.includes(bad), t + ' in content.db has ' + bad);
  }
  assert.ok(tables.includes('questions') && !tables.includes('users') && !tables.includes('payments'));
  c.close();
});

test('insights are admin-only counts; money needs the owner key', async () => {
  assert.equal((await learner.call('GET', '/api/admin/insights')).status, 403);
  const r = await admin.call('GET', '/api/admin/insights?days=7');
  assert.equal(r.status, 200); assert.equal(r.body.series.active.length, 7);
  assert.ok(r.body.people.today >= 1, 'signed-in people count as active');
  assert.ok(!JSON.stringify(r.body).includes('@test.local'), 'no emails');
  assert.equal((await admin.call('POST', '/api/admin/insights/money', { key: 'wrong-key-123' })).status, 403);
  assert.equal(typeof (await admin.call('POST', '/api/admin/insights/money', { key: 'owner-key-for-tests' })).body.revenue, 'number');
});

test('the live bank downloads as a snapshot that a fresh server can load', async () => {
  assert.equal((await learner.call('GET', '/api/admin/content/snapshot')).status, 403);
  const r = await admin.call('GET', '/api/admin/content/snapshot');
  assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition'), /attachment/);
  const snap = r.body;
  assert.ok(snap.tables.questions.length > 0); assert.ok(!snap.tables.users && !snap.tables.payments, 'content only');
  // the GitHub job: token works, and it only ever gets the public copy
  assert.equal((await fetch(BASE + '/api/admin/content/snapshot', { headers: { authorization: 'Bearer wrong-token-wrong-token-xx' } })).status, 401);
  const pub = await (await fetch(BASE + '/api/admin/content/snapshot', { headers: { authorization: 'Bearer snapshot-token-for-the-tests-0123' } })).json();
  assert.equal(pub.public, true); assert.ok(pub.tables.questions.every((q) => !q.premium), 'no Premium questions in the public copy');
  // a brand-new machine: empty databases plus the snapshot
  const fresh = mkdtempSync(join(tmpdir(), 'dsa-fresh-')); mkdirSync(join(fresh, 'content'));
  writeFileSync(join(fresh, 'content', 'snapshot.json'), JSON.stringify(snap));
  const out = execFileSync(process.execPath, [resolve('scripts/content.js'), 'import'], { cwd: fresh, env: { ...env, USER_DB_PATH: join(fresh, 'u.db'), CONTENT_DB_PATH: join(fresh, 'c.db') }, encoding: 'utf8' });
  assert.match(out, /Imported \d+ rows/);
  const c = new DatabaseSync(join(fresh, 'c.db'));
  assert.equal(c.prepare('SELECT COUNT(*) n FROM questions').get().n, snap.tables.questions.length);
  c.close(); try { rmSync(fresh, { recursive: true, force: true }); } catch { /* Windows */ }
});

test('the owner can download full database backups; nobody else can', async () => {
  assert.equal((await learner.call('POST', '/api/admin/team/backup', { key: 'owner-key-for-tests', which: 'users' })).status, 403);
  assert.equal((await admin.call('POST', '/api/admin/team/backup', { key: 'wrong-key-123', which: 'users' })).status, 403);
  const r = await fetch(BASE + '/api/admin/team/backup', { method: 'POST', headers: { 'content-type': 'application/json', cookie: admin.cookie }, body: JSON.stringify({ key: 'owner-key-for-tests', which: 'users' }) });
  assert.equal(r.status, 200);
  const head = Buffer.from(await r.arrayBuffer()).subarray(0, 15).toString();
  assert.equal(head, 'SQLite format 3', 'a real SQLite file');
});

test('the free pattern matcher: exact names are spot on, siblings are close, others are off', () => {
  const pat = (id) => { const p = PATTERNS.find((x) => x[0] === id); return { id: p[0], name: p[1], family: p[3], aliases: p[4], summary: p[5] }; };
  assert.equal(matchGuess('Sliding Window!', pat('sliding-window')), 'spot_on');
  assert.equal(matchGuess('i think two pointers', pat('sliding-window')), 'close');
  assert.equal(matchGuess('0/1 knapsack', pat('knapsack')), 'spot_on');
  assert.equal(matchGuess('dynamic programming', pat('knapsack')), 'close');
  assert.equal(matchGuess('union find', pat('knapsack')), 'off');
  assert.equal(matchGuess('some clever trick with the numbers', pat('knapsack')), null, 'unknown wording goes to the AI judge');
});

test('pattern drills are Premium: four hidden scenarios, graded once each, in order', async () => {
  const free = client();
  await free.call('POST', '/api/auth/register', { email: 'drill-free@test.local', password: 'correct-horse' });
  assert.equal((await free.call('GET', '/api/drills')).status, 402, 'free accounts are locked out');
  const s = await admin.call('POST', '/api/drills/start');
  assert.equal(s.status, 200); assert.equal(s.body.items.length, 4);
  assert.ok(!JSON.stringify(s.body).includes('leetcode.com'), 'no source links while drilling');
  assert.equal((await admin.call('POST', `/api/drills/${s.body.id}/answer`, { index: 1, guess: 'stack' })).status, 400, 'in order');
  const a = await admin.call('POST', `/api/drills/${s.body.id}/answer`, { index: 0, guess: 'zzz qqq' });
  assert.equal(a.status, 200); assert.equal(a.body.verdict, 'off');
  assert.ok(a.body.reveal.pattern.name && a.body.reveal.pattern.summary && a.body.reveal.title);
  assert.equal((await admin.call('POST', `/api/drills/${s.body.id}/answer`, { index: 0, guess: 'again' })).status, 409);
  const ok = await admin.call('POST', `/api/drills/${s.body.id}/answer`, { index: 1, guess: '' });
  assert.equal(ok.body.verdict, 'timeout');
  assert.equal((await other.call('POST', `/api/drills/${s.body.id}/answer`, { index: 2, guess: 'x' })).status === 200, false, "someone else's drill");
});

test('visitors can try the drill and read public scenarios, and nothing else', async () => {
  const guest = client();
  const d = await guest.call('POST', '/api/public/drill', {});
  assert.equal(d.status, 200); assert.equal(d.body.items.length, 3);
  assert.deepEqual(Object.keys(d.body.items[0]).sort(), ['scenario', 'statement', 'title', 'token']);
  const a = await guest.call('POST', '/api/public/drill/answer', { token: d.body.items[0].token, guess: 'zzz' });
  assert.equal(a.body.verdict, 'off'); assert.ok(a.body.pattern && a.body.summary);
  assert.equal((await guest.call('POST', '/api/public/drill/answer', { token: d.body.items[0].token, guess: a.body.pattern })).body.verdict, 'spot_on');
  assert.equal((await guest.call('POST', '/api/public/drill/answer', { token: 'nope', guess: 'x' })).status, 400);
  const map = await (await fetch(BASE + '/sitemap.xml')).text();
  const path = /<loc>[^<]*(\/practice\/[^<]+)<\/loc>/.exec(map)[1];
  const page = await fetch(BASE + path); assert.equal(page.status, 200);
  const html = await page.text(); assert.match(html, /<h1>/); assert.ok(!html.includes('leetcode.com'));
  assert.equal((await fetch(BASE + '/practice/not-real-99999')).status, 404);
  assert.equal((await guest.call('GET', '/api/readiness')).status, 401);
});

test("imported LeetCode wording is never served to learners, and rewriting it makes it ours", async () => {
  const c = contentDb();
  const id = c.prepare("SELECT id FROM questions WHERE source_id='climbing-stairs'").get().id;
  c.prepare("UPDATE questions SET origin='imported', statement='THEIR WORDS', constraints='THEIR LIMITS', hints='[]', examples='[]', io_desc='' WHERE id=?").run(id); c.close();
  const fresh = client();
  await fresh.call('POST', '/api/auth/register', { email: 'wording@test.local', password: 'correct-horse' });
  const q = await fresh.call('GET', '/api/questions/' + id);
  assert.equal(q.status, 200); assert.ok(q.body.question.text_removed); assert.ok(!JSON.stringify(q.body).includes('THEIR')); assert.ok(q.body.variants.length);
  await admin.call('PUT', '/api/admin/questions/' + id, { statement: 'Our own statement.' });
  assert.ok((await fresh.call('GET', '/api/questions/' + id)).body.question.text_removed, 'their constraints are still there');
  await admin.call('PUT', '/api/admin/questions/' + id, { constraints: 'n up to 45' });
  assert.equal((await fresh.call('GET', '/api/questions/' + id)).body.question.statement, 'Our own statement.');
});

test('an invite rewards both people once, and only after the email is confirmed', async () => {
  const inviter = client(), friend = client();
  await inviter.call('POST', '/api/auth/register', { email: 'inviter@test.local', password: 'correct-horse' });
  const ref = (await inviter.call('GET', '/api/referral')).body.url.split('ref=')[1];
  await friend.call('POST', '/api/auth/register', { email: 'friend@test.local', password: 'correct-horse', ref });
  assert.equal((await friend.call('GET', '/api/auth/me')).body.plan, 'free');
  await friend.call('POST', '/api/auth/verify', { token: await mailedToken('friend@test.local', 'verify') });
  const until = (await friend.call('GET', '/api/auth/me')).body.premium_until;
  assert.equal((await inviter.call('GET', '/api/auth/me')).body.plan, 'premium'); assert.ok(until);
  await friend.call('POST', '/api/auth/forgot', { email: 'friend@test.local' });
  await friend.call('POST', '/api/auth/reset', { token: await mailedToken('friend@test.local', 'reset'), password: 'another-horse' });
  assert.equal((await friend.call('GET', '/api/auth/me')).body.premium_until, until, 'no second reward');
  assert.equal((await inviter.call('GET', '/api/referral')).body.earned, 7);
});

test('codes: admin-made, limited, one use per person, recorded only when paid; the pass is once per account', async () => {
  const buyer = client();
  const reg = await buyer.call('POST', '/api/auth/register', { email: 'code-buyer@test.local', password: 'correct-horse' });
  assert.equal(reg.status, 200, JSON.stringify(reg.body));
  assert.equal((await buyer.call('POST', '/api/admin/premium/coupons', { code: 'HACK100', kind: 'days', value: 90, max_uses: 1 })).status, 403);
  assert.equal((await admin.call('POST', '/api/admin/premium/coupons', { code: 'all', kind: 'percent', value: 100 })).status, 400);
  assert.equal((await admin.call('POST', '/api/admin/premium/coupons', { code: 'club20', kind: 'percent', value: 20, max_uses: 1 })).status, 200);
  assert.equal((await admin.call('POST', '/api/admin/premium/coupons', { code: 'FREE7', kind: 'days', value: 7, max_uses: 1 })).status, 200);
  assert.equal((await buyer.call('POST', '/api/premium/coupon', { code: 'FREE7' })).status, 403, 'unconfirmed email');
  await buyer.call('POST', '/api/auth/verify', { token: await mailedToken('code-buyer@test.local', 'verify') });
  assert.equal((await buyer.call('POST', '/api/premium/coupon', { code: 'free7' })).body.value, 7);
  assert.equal((await buyer.call('POST', '/api/premium/coupon', { code: 'FREE7' })).status, 400, 'used');
  assert.equal((await buyer.call('POST', '/api/premium/coupon', { code: 'CLUB20' })).body.value, 20);
  const db = userDb(), uid = db.prepare("SELECT id FROM users WHERE email='code-buyer@test.local'").get().id;
  db.prepare("INSERT INTO payments (user_id, order_id, plan, amount, currency, coupon) VALUES (?,'order_pass','placement',23920,'INR','CLUB20')").run(uid);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM coupon_uses WHERE code='CLUB20'").get().n, 0);
  const body = { razorpay_order_id: 'order_pass', razorpay_payment_id: 'pay_pass', razorpay_signature: sign('order_pass|pay_pass', KEY_SECRET) };
  const before = Date.parse((await buyer.call('GET', '/api/auth/me')).body.premium_until.replace(' ', 'T') + 'Z');
  const r = await buyer.call('POST', '/api/premium/verify', body); assert.equal(r.status, 200);
  assert.equal(Math.round((Date.parse(r.body.premium_until.replace(' ', 'T') + 'Z') - before) / 864e5), 90);
  assert.equal((await buyer.call('POST', '/api/premium/verify', body)).body.premium_until, r.body.premium_until, 'settles once');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM coupon_uses WHERE code='CLUB20'").get().n, 1); db.close();
  assert.equal((await buyer.call('POST', '/api/premium/order', { plan: 'placement' })).status, 409, 'one pass per account');
  assert.equal((await other.call('POST', '/api/premium/order', { plan: 'monthly', coupon: 'CLUB20' })).status, 400, 'limit reached');
});

test('readiness starts at zero and rises with a solved problem', async () => {
  const me = client();
  await me.call('POST', '/api/auth/register', { email: 'ready@test.local', password: 'correct-horse' });
  const a = (await me.call('GET', '/api/readiness')).body;
  assert.equal(a.score, 0); assert.ok(a.next.length);
  await me.call('POST', `/api/questions/${a.next[0].id}/progress`, { status: 'solved_independent' });
  const b = (await me.call('GET', '/api/readiness')).body;
  assert.ok(b.score > 0); assert.ok(!b.next.some((q) => q.id === a.next[0].id));
});

test('next-for-you picks come with reasons and skip what is already solved', async () => {
  const me = client();
  await me.call('POST', '/api/auth/register', { email: 'next@test.local', password: 'correct-horse' });
  const a = (await me.call('GET', '/api/next')).body;
  assert.ok(a.items.length > 0); assert.ok(a.items.every((q) => q.reason && q.title && q.difficulty));
  await me.call('POST', '/api/questions/' + a.items[0].id + '/progress', { status: 'solved_independent' });
  assert.ok(!(await me.call('GET', '/api/next')).body.items.some((q) => q.id === a.items[0].id));
});

test('contest calendar link serves an ics feed and stops working when revoked', async () => {
  const me = client();
  await me.call('POST', '/api/auth/register', { email: 'cal@test.local', password: 'correct-horse' });
  const u = userDb(); u.prepare("INSERT OR REPLACE INTO contests (site, id, name, kind, start_at, duration_s, url, estimated) VALUES ('cf','9999','Test Round','div2',?,7200,'https://codeforces.com/contests/9999',0)").run(Math.floor(Date.now() / 1000) + 86400); u.close();
  assert.ok((await me.call('GET', '/api/contests')).body.contests.some((c) => c.id === '9999'));
  const made = (await me.call('POST', '/api/contests/calendar', { sites: ['cf'] })).body;
  const path = new URL(made.url).pathname;
  const ics = await me.call('GET', path);
  assert.equal(ics.status, 200); assert.match(ics.body, /BEGIN:VCALENDAR/); assert.match(ics.body, /Test Round/); assert.match(ics.body, /TRIGGER:-PT30M/);
  await me.call('DELETE', '/api/contests/calendar');
  assert.equal((await me.call('GET', path)).status, 404);
  assert.equal((await me.call('PUT', '/api/contests/digest', { on: true })).status, 403);
  for (const p of ['/api/contests/mine', '/api/contests/progress', '/api/contests/next', '/api/contests/summary']) assert.equal((await me.call('GET', p)).status, 200, p);
});

test('a mock slot can be booked by exactly one person when many try at once', async () => {
  const host = client(), rivals = Array.from({ length: 8 }, () => client());
  await host.call('POST', '/api/auth/register', { email: 'mockhost@test.local', password: 'correct-horse' });
  for (const [i, c] of rivals.entries()) await c.call('POST', '/api/auth/register', { email: `rival${i}@test.local`, password: 'correct-horse' });
  const u = userDb(); u.exec("UPDATE users SET email_verified=1 WHERE email LIKE 'mockhost@%' OR email LIKE 'rival%'"); u.close();
  const slot = await host.call('POST', '/api/rooms/slots', { start_at: Math.floor(Date.now() / 1000) + 3600, level: 'Easy' });
  assert.equal(slot.status, 200);
  const results = await Promise.all(rivals.map((c) => c.call('POST', `/api/rooms/slots/${slot.body.id}/claim`)));
  const won = results.filter((r) => r.status === 200);
  assert.equal(won.length, 1); assert.ok(results.filter((r) => r.status === 409).length === rivals.length - 1);
  const winner = rivals[results.indexOf(won[0])], rid = won[0].body.room_id;
  assert.equal((await rivals[results.indexOf(won[0]) === 0 ? 1 : 0].call('GET', `/api/rooms/${rid}`)).status, 403);
  assert.equal((await host.call('GET', `/api/rooms/${rid}/kit`)).status, 403);
  await host.call('POST', `/api/rooms/${rid}/join`); await winner.call('POST', `/api/rooms/${rid}/join`);
  const room = (await host.call('GET', `/api/rooms/${rid}`)).body;
  assert.equal(room.phase.half, 1); assert.equal(room.you_lead, true);
  assert.equal((await host.call('GET', `/api/rooms/${rid}/kit`)).status, 200);
  assert.equal((await winner.call('GET', `/api/rooms/${rid}/kit`)).status, 403);
  const peer = (await winner.call('GET', `/api/rooms/${rid}`)).body.members.find((m) => m.role === 'a').id;
  assert.equal((await winner.call('POST', `/api/rooms/${rid}/signal`, { to: peer, kind: 'offer', body: '{"sdp":1}' })).status, 200);
  const polled = (await host.call('GET', `/api/rooms/${rid}/poll`)).body;
  assert.equal(polled.signals.length, 1); assert.equal(polled.signals[0].kind, 'offer');
  assert.equal((await host.call('GET', `/api/rooms/ice/servers`)).body.relay, false);
});

test('the C++ runner needs an account and rejects empty or oversized code before calling out', async () => {
  assert.equal((await client().call('POST', '/api/run', { code: 'int main(){}' })).status, 401);
  assert.equal((await learner.call('POST', '/api/run', { code: '   ' })).status, 400);
  assert.equal((await learner.call('POST', '/api/run', { code: 'x'.repeat(70000) })).status, 413);
});

test('deleting an account needs the password and removes the user and their progress', async () => {
  const c = client();
  await c.call('POST', '/api/auth/register', { email: 'leaving@test.local', password: 'correct-horse' });
  await c.call('POST', '/api/questions/1/progress', { code: 'x', code_lang: 'C++' });
  assert.equal((await c.call('POST', '/api/auth/delete', { password: 'wrong-password' })).status, 401);
  assert.equal((await c.call('POST', '/api/auth/delete', { password: 'correct-horse' })).status, 200);
  assert.equal((await c.call('GET', '/api/auth/me')).status, 401);
  const again = client();
  assert.equal((await again.call('POST', '/api/auth/login', { email: 'leaving@test.local', password: 'correct-horse' })).status, 401);
});

// keep last: it uses up the sign-in allowance for this IP
test('repeated failed logins are rate limited', async () => {
  const c = client(); let limited = false;
  for (let i = 0; i < 120 && !limited; i++) limited = (await c.call('POST', '/api/auth/login', { email: 'learner@test.local', password: 'guess' + i })).status === 429;
  assert.ok(limited, 'expected a 429 within 90 attempts');
});

test('vercel.json allows exactly the inline script that index.html ships', async () => {
  const { readFileSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const html = readFileSync('index.html', 'utf8');
  const csp = JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    assert.ok(csp.includes(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`), 'update the script hash in vercel.json after editing the inline script in index.html');
});
