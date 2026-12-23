'use strict';

// Testing Team — node:test + built-in fetch, ephemeral port, in-memory DB.
// Covers core logic, API, auth, moderation, CRUD, export, wrong input,
// full user flow and persistence across restart.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { createServer } = require('../server');
const { scoreOffer } = require('../lib/scoring');

const adminPassword = 'Admin-' + crypto.randomUUID();
const userPassword = 'User-' + crypto.randomUUID();
const newPassword = 'New-' + crypto.randomUUID();

let server;
let base;

before(async () => {
  server = await createServer({
    dbPath: ':memory:',
    seedSampleData: true,
    adminEmail: 'admin@offercheck.test',
    adminPassword,
    adminName: 'Test Admin',
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

function cookieFrom(res) {
  const setCookie = res.headers.get('set-cookie') || '';
  return setCookie.split(';')[0];
}

async function req(method, urlPath, { body, cookie, headers } = {}) {
  const res = await fetch(base + urlPath, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(headers || {}),
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, data, cookie: cookieFrom(res), headers: res.headers };
}

const post = (p, body, opts = {}) => req('POST', p, { body, ...opts });

async function registerUser(email = `student-${crypto.randomUUID().slice(0, 8)}@example.com`) {
  const r = await post('/api/auth/register', { name: 'Test Student', email, password: userPassword });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.ok(r.cookie.includes('offercheck_session='));
  return { email, cookie: r.cookie, user: r.data.user };
}

async function loginAdmin() {
  const r = await post('/api/auth/login', { email: 'admin@offercheck.test', password: adminPassword });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.user.role, 'admin');
  return r.cookie;
}

// ---------- core logic ----------
test('low-risk offer scores low', () => {
  const r = scoreOffer({
    message: 'Thank you for applying. Interview next week. There is no fee for this internship.',
    answers: { officialDomain: true, collegeConfirmed: true },
  });
  assert.equal(r.level, 'fewer');
  assert.ok(r.score < 20);
  assert.match(r.disclaimer, /not a verdict/);
});

test('fee + mandatory + final day scores high', () => {
  const r = scoreOffer({
    message: 'Congratulations you are selected through your college. Mandatory training. Registration fee Rs 1594. Final day, pay now via UPI QR code. WhatsApp only.',
    answers: {},
  });
  assert.ok(['high', 'very_high'].includes(r.level), r.level);
  const ids = r.signals.map((s) => s.id);
  assert.ok(ids.includes('fee_before_joining') && ids.includes('urgency_pressure') && ids.includes('mandatory_selected'));
});

test('OTP request triggers critical override', () => {
  const r = scoreOffer({ message: 'Please share your OTP to confirm joining.', answers: { collegeConfirmed: true, officialDomain: true } });
  assert.equal(r.hasCritical, true);
  assert.ok(['high', 'very_high'].includes(r.level));
});

test('"no fee" and "fee illa" negations do not flag fee', () => {
  for (const message of ['No registration fee and no hidden charges.', 'Indha internship ku fee illa, free internship dhaan.']) {
    const ids = scoreOffer({ message, answers: {} }).signals.map((s) => s.id);
    assert.ok(!ids.includes('fee_before_joining'), message);
  }
});

// ---------- public API ----------
test('health + homepage + security headers + seed sample data', async () => {
  const health = await req('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.schemaVersion, 3);
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  const html = await home.text();
  assert.match(html, /OfferCheck/);
  assert.ok(!/coming soon/i.test(html), 'no coming-soon placeholders');
  const reports = await req('GET', '/api/reports');
  assert.ok(reports.data.total >= 3, 'seeded sample reports present');
  assert.ok(reports.data.reports.some((r) => r.companyLabel.includes('[Sample]')));
});

test('unknown path 404, traversal blocked', async () => {
  assert.equal((await req('GET', '/../server.js')).status, 404);
  assert.equal((await req('GET', '/api/nope')).status, 404);
});

test('guest check works and saves no history/report', async () => {
  const beforeStats = (await req('GET', '/api/stats')).data;
  const r = await post('/api/check', { message: 'Registration fee Rs 999. Final day pay now.', answers: {} });
  assert.equal(r.status, 200);
  assert.equal(r.data.savedToHistory, false);
  assert.equal(r.data.historyId, null);
  const afterStats = (await req('GET', '/api/stats')).data;
  assert.equal(afterStats.total, beforeStats.total);
});

test('wrong input: empty 400, invalid JSON 400, oversized 413, non-JSON 415', async () => {
  assert.equal((await post('/api/check', { message: '', answers: {} })).status, 400);
  assert.equal((await post('/api/check', '{not json')).status, 400);
  assert.equal((await post('/api/check', { message: 'x'.repeat(40000), answers: {} })).status, 413);
  const res = await fetch(base + '/api/check', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'hi' });
  assert.equal(res.status, 415);
});

test('cross-site Origin POST is blocked 403', async () => {
  const r = await post('/api/check', { message: 'fee Rs 100', answers: {} }, { headers: { Origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
});

// ---------- auth ----------
test('register validation: bad email, short password, duplicate email', async () => {
  assert.equal((await post('/api/auth/register', { name: 'A B', email: 'not-an-email', password: userPassword })).status, 400);
  assert.equal((await post('/api/auth/register', { name: 'A B', email: 'a@example.com', password: 'short' })).status, 400);
  const { email } = await registerUser();
  assert.equal((await post('/api/auth/register', { name: 'A B', email, password: userPassword })).status, 409);
});

test('login wrong password 401; correct login + me + logout flow', async () => {
  const { email, cookie } = await registerUser();
  assert.equal((await post('/api/auth/login', { email, password: 'Wrong-' + crypto.randomUUID() })).status, 401);
  const login = await post('/api/auth/login', { email, password: userPassword });
  assert.equal(login.status, 200);
  const me = await req('GET', '/api/auth/me', { cookie: login.cookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, email);
  assert.ok(!('password_hash' in me.data.user) && !('passwordHash' in me.data.user));
  await post('/api/auth/logout', {}, { cookie: login.cookie });
  assert.equal((await req('GET', '/api/auth/me', { cookie: login.cookie })).status, 401);
  assert.equal((await req('GET', '/api/auth/me')).status, 401);
  assert.ok(cookie);
});

test('protected routes reject guests 401 and non-admin admin routes 403', async () => {
  assert.equal((await req('GET', '/api/me/history')).status, 401);
  assert.equal((await req('GET', '/api/admin/reports')).status, 401);
  const { cookie } = await registerUser();
  assert.equal((await req('GET', '/api/admin/reports', { cookie })).status, 403);
  assert.equal((await req('GET', '/api/admin/users', { cookie })).status, 403);
});

// ---------- full user flow ----------
test('full flow: register -> check saves history -> report pending -> admin approves -> public -> edit -> re-approve -> delete', async () => {
  const { cookie } = await registerUser();
  const check = await post('/api/check',
    { message: 'Mandatory training, registration fee Rs 1500, final day pay now via UPI.', answers: {} },
    { cookie });
  assert.equal(check.status, 200);
  assert.equal(check.data.savedToHistory, true);
  assert.ok(check.data.historyId);

  const history = await req('GET', '/api/me/history', { cookie });
  assert.equal(history.data.history.length, 1);
  assert.equal(history.data.history[0].id, check.data.historyId);
  const one = await req('GET', '/api/me/history/' + check.data.historyId, { cookie });
  assert.equal(one.status, 200);
  assert.ok(one.data.item.checklist.length >= 5);

  const created = await post('/api/reports', {
    message: 'Mandatory training, registration fee Rs 1500, final day pay now via UPI.',
    answers: {},
    companyLabel: 'Flow Test Co',
    category: 'training',
    summary: 'Fee ketanga. Contact test@example.com 9876543210',
    score: 0, level: 'fewer', // fake client values must be ignored
  }, { cookie });
  assert.equal(created.status, 201);
  assert.ok(created.data.score >= 40);
  assert.equal(created.data.report.status, 'pending');
  assert.ok(!created.data.report.summary.includes('test@example.com'), 'email redacted');
  assert.ok(!created.data.report.summary.includes('9876543210'), 'phone redacted');
  const reportId = created.data.report.id;

  // Pending report is NOT public yet.
  const pubBefore = await req('GET', '/api/reports?q=Flow%20Test');
  assert.equal(pubBefore.data.total, 0);
  // But owner sees it in dashboard.
  const mine = await req('GET', '/api/me/reports', { cookie });
  assert.ok(mine.data.reports.some((r) => r.id === reportId && r.status === 'pending'));

  // Admin approves -> public.
  const adminCookie = await loginAdmin();
  const pending = await req('GET', '/api/admin/reports?status=pending', { cookie: adminCookie });
  assert.ok(pending.data.reports.some((r) => r.id === reportId));
  const approved = await req('PATCH', '/api/admin/reports/' + reportId, { cookie: adminCookie, body: { status: 'approved' } });
  assert.equal(approved.status, 200);
  const pubAfter = await req('GET', '/api/reports?q=Flow%20Test');
  assert.equal(pubAfter.data.total, 1);
  assert.equal(pubAfter.data.reports[0].note, 'User-reported, unverified');

  // Owner edit -> back to pending, disappears from public.
  const edited = await req('PATCH', '/api/me/reports/' + reportId, {
    cookie, body: { companyLabel: 'Flow Test Co Edited', category: 'internship', summary: 'Edited summary' },
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.report.status, 'pending');
  assert.equal((await req('GET', '/api/reports?q=Flow%20Test')).data.total, 0);

  // Admin rejects, then owner deletes.
  const rejected = await req('PATCH', '/api/admin/reports/' + reportId, { cookie: adminCookie, body: { status: 'rejected' } });
  assert.equal(rejected.data.report.status, 'rejected');
  assert.equal((await req('DELETE', '/api/me/reports/' + reportId, { cookie })).status, 200);
  assert.equal((await req('DELETE', '/api/me/reports/' + reportId, { cookie })).status, 404);

  // History delete.
  assert.equal((await req('DELETE', '/api/me/history/' + check.data.historyId, { cookie })).status, 200);
  assert.equal((await req('GET', '/api/me/history', { cookie })).data.history.length, 0);
});

test('users cannot touch other users history/reports', async () => {
  const a = await registerUser();
  const b = await registerUser();
  const check = await post('/api/check', { message: 'Registration fee Rs 500 final day', answers: {} }, { cookie: a.cookie });
  assert.equal((await req('GET', '/api/me/history/' + check.data.historyId, { cookie: b.cookie })).status, 404);
  assert.equal((await req('DELETE', '/api/me/history/' + check.data.historyId, { cookie: b.cookie })).status, 404);
  const rep = await post('/api/reports', { message: 'fee Rs 500', answers: {}, companyLabel: 'Owner Only Co', category: 'job', summary: '' }, { cookie: a.cookie });
  const id = rep.data.report.id;
  assert.equal((await req('PATCH', '/api/me/reports/' + id, { cookie: b.cookie, body: { companyLabel: 'Hacked', category: 'job', summary: '' } })).status, 404);
  assert.equal((await req('DELETE', '/api/me/reports/' + id, { cookie: b.cookie })).status, 404);
});

test('anonymous report is pending; admin can delete it', async () => {
  const created = await post('/api/reports', { message: 'fee Rs 700 final day', answers: {}, companyLabel: 'Anon Co', category: 'other', summary: '' });
  assert.equal(created.status, 201);
  assert.equal(created.data.report.status, 'pending');
  const adminCookie = await loginAdmin();
  assert.equal((await req('DELETE', '/api/admin/reports/' + created.data.report.id, { cookie: adminCookie })).status, 200);
});

test('change password, export my data, delete account', async () => {
  const { email, cookie } = await registerUser();
  await post('/api/check', { message: 'fee Rs 300', answers: {} }, { cookie });
  assert.equal((await post('/api/auth/change-password',
    { currentPassword: 'Wrong-' + crypto.randomUUID(), newPassword }, { cookie })).status, 401);
  const changed = await post('/api/auth/change-password', { currentPassword: userPassword, newPassword }, { cookie });
  assert.equal(changed.status, 200);
  assert.equal((await post('/api/auth/login', { email, password: userPassword })).status, 401);
  assert.equal((await post('/api/auth/login', { email, password: newPassword })).status, 200);

  const exp = await fetch(base + '/api/me/export', { headers: { Cookie: cookie } });
  assert.equal(exp.status, 200);
  assert.match(exp.headers.get('content-disposition'), /offercheck-my-data\.json/);
  const data = await exp.json();
  assert.equal(data.user.email, email);
  assert.equal(data.history.length, 1);

  assert.equal((await req('DELETE', '/api/auth/me', { cookie, body: { password: userPassword } })).status, 401);
  assert.equal((await req('DELETE', '/api/auth/me', { cookie, body: { password: newPassword } })).status, 200);
  assert.equal((await req('GET', '/api/auth/me', { cookie })).status, 401);
});

test('admin stats + users list; invalid status/risk 400; limit clamp; SQLi safe; CSV export', async () => {
  const adminCookie = await loginAdmin();
  const stats = await req('GET', '/api/admin/stats', { cookie: adminCookie });
  assert.equal(stats.status, 200);
  assert.ok(stats.data.users >= 2);
  assert.ok('pending' in stats.data.byStatus || 'approved' in stats.data.byStatus);
  const users = await req('GET', '/api/admin/users', { cookie: adminCookie });
  assert.ok(users.data.users.some((u) => u.role === 'admin'));
  assert.ok(!JSON.stringify(users.data).includes('password'));
  assert.equal((await req('GET', '/api/admin/reports?status=hack', { cookie: adminCookie })).status, 400);
  assert.equal((await req('GET', '/api/reports?risk=hack')).status, 400);
  const clamped = await req('GET', '/api/reports?limit=10000');
  assert.ok(clamped.data.reports.length <= 50);
  const sqli = await req('GET', '/api/reports?q=' + encodeURIComponent("' OR 1=1 --"));
  assert.equal(sqli.status, 200);
  assert.equal(sqli.data.total, 0);
  const csv = await fetch(base + '/api/reports/export.csv');
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  const text = await csv.text();
  assert.ok(text.startsWith('created_at,company_label,category,score,level,signals,summary,status'));
  assert.ok(text.includes('[Sample]'));
});

test('XSS payload stored as inert text; frontend has no innerHTML; all buttons wired', async () => {
  const payload = '<script>alert(1)</script>';
  const created = await post('/api/reports', {
    message: 'Registration fee Rs 500.', answers: {}, companyLabel: payload, category: 'internship', summary: payload,
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.report.summary, payload);
  const appJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  assert.ok(!/\.innerHTML/.test(appJs));
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const ids = [...html.matchAll(/<button[^>]*id="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 15, `buttons: ${ids.join(',')}`);
  for (const id of ids) assert.ok(appJs.includes(`'${id}'`), `button #${id} not wired`);
  assert.ok(appJs.includes('copyBtn'));
  const design = fs.readFileSync(path.join(__dirname, '..', 'DESIGN.md'), 'utf8');
  assert.match(design, /--brand/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  for (const token of ['--brand', '--bg', '--card', '--text', '--border']) {
    assert.ok(css.includes(token), `CSS token ${token} missing`);
    assert.ok(design.includes(token), `DESIGN.md token ${token} missing`);
  }
});

test('persistence across server restart (file DB, user + report survive)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offercheck-test-'));
  const dbPath = path.join(dir, 'app.db');
  const email = 'persist@example.com';
  let reportId;
  {
    const s1 = await createServer({ dbPath, seedSampleData: false });
    await new Promise((r) => s1.listen(0, '127.0.0.1', r));
    const b1 = `http://127.0.0.1:${s1.address().port}`;
    const reg = await fetch(b1 + '/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Persist User', email, password: userPassword }),
    });
    assert.equal(reg.status, 201);
    const cookie = (reg.headers.get('set-cookie') || '').split(';')[0];
    const rep = await fetch(b1 + '/api/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ message: 'fee Rs 900 final day', answers: {}, companyLabel: 'Persist Co', category: 'job', summary: 'restart test' }),
    });
    assert.equal(rep.status, 201);
    reportId = (await rep.json()).report.id;
    await new Promise((r) => s1.close(r));
  }
  {
    const s2 = await createServer({ dbPath, seedSampleData: false });
    await new Promise((r) => s2.listen(0, '127.0.0.1', r));
    const b2 = `http://127.0.0.1:${s2.address().port}`;
    const login = await fetch(b2 + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: userPassword }),
    });
    assert.equal(login.status, 200, 'user survives restart');
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const mine = await (await fetch(b2 + '/api/me/reports', { headers: { Cookie: cookie } })).json();
    assert.ok(mine.reports.some((r) => r.id === reportId), 'report survives restart');
    await new Promise((r) => s2.close(r));
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('production mode: Secure session cookie when cookieSecure is on', async () => {
  const s = await createServer({ dbPath: ':memory:', seedSampleData: false, cookieSecure: true });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const b = `http://127.0.0.1:${s.address().port}`;
  const res = await fetch(b + '/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Prod User', email: 'prod@example.com', password: userPassword }),
  });
  assert.equal(res.status, 201);
  const setCookie = res.headers.get('set-cookie') || '';
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  await new Promise((r) => s.close(r));
});
