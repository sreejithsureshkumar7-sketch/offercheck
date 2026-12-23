'use strict';

// Testing Team — real-world upgrade (DESIGN.md §12): trust pages, PWA shell,
// share/feedback surface, security headers, feedback flow + rate limit.
// Isolated server + in-memory DB so rate-limit counts are deterministic.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createServer } = require('../server');

const adminPassword = 'Admin-' + crypto.randomUUID();
let server;
let base;

before(async () => {
  server = await createServer({
    dbPath: ':memory:',
    seedSampleData: false,
    adminEmail: 'admin@offercheck.test',
    adminPassword,
    adminName: 'Test Admin',
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

async function req(method, urlPath, { body, cookie } = {}) {
  const res = await fetch(base + urlPath, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, data, headers: res.headers, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
const post = (p, body, opts = {}) => req('POST', p, { body, ...opts });

test('trust pages serve with fairness + privacy copy', async () => {
  for (const [pathName, needle] of [
    ['/privacy', 'is not saved'],
    ['/terms', 'not legal advice'],
    ['/about', 'CodeQor'],
  ]) {
    const r = await req('GET', pathName);
    assert.equal(r.status, 200, pathName);
    assert.match(r.headers.get('content-type'), /text\/html/);
    assert.ok(r.data.raw.includes(needle), pathName);
    assert.ok(r.data.raw.includes('scam'), pathName + ' fairness line');
    assert.ok(r.data.raw.includes('/privacy') && r.data.raw.includes('/terms'), pathName + ' footer links');
  }
});

test('homepage has share meta, PWA links, wake/offline + feedback UI', async () => {
  const r = await req('GET', '/');
  assert.equal(r.status, 200);
  for (const needle of [
    'name="description"', 'property="og:title"', 'property="og:image"',
    'rel="manifest"', 'rel="icon"', 'id="wakeBanner"', 'id="offlineBanner"',
    'server is waking up', 'id="shareWhatsAppBtn"', 'id="copyResultBtn"',
    'Is this result wrong?', 'id="sendGeneralFeedbackBtn"', 'How is the score calculated?',
    'internship.aicte-india.org', 'cybercrime.gov.in', 'id="sampleCritical"',
    'id="installBtn"', 'Paste the message',
  ]) assert.ok(r.data.raw.includes(needle), needle);
});

test('PWA + SEO files serve with correct types; SW never caches API', async () => {
  const manifest = await req('GET', '/manifest.webmanifest');
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type'), /manifest\+json/);
  assert.equal(manifest.data.display, 'standalone');
  assert.ok(manifest.data.icons.some((i) => i.sizes === '512x512'));

  const sw = await req('GET', '/sw.js');
  assert.equal(sw.status, 200);
  assert.ok(sw.data.raw.includes("startsWith('/api/')"));
  assert.ok(sw.data.raw.includes('offercheck-shell'));

  for (const [pathName, type] of [
    ['/robots.txt', /text\/plain/], ['/sitemap.xml', /xml/],
    ['/icon.svg', /svg/], ['/icon-192.png', /png/], ['/icon-512.png', /png/],
  ]) {
    const r = await req('GET', pathName);
    assert.equal(r.status, 200, pathName);
    assert.match(r.headers.get('content-type'), type, pathName);
  }
  const robots = await req('GET', '/robots.txt');
  assert.ok(robots.data.raw.includes('Disallow: /api/'));
});

test('security headers on pages and API', async () => {
  for (const pathName of ['/', '/api/health', '/privacy']) {
    const r = await req('GET', pathName);
    const csp = r.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("default-src 'self'"), pathName);
    assert.ok(csp.includes("frame-ancestors 'none'"), pathName);
    assert.ok(csp.includes("worker-src 'self'"), pathName);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.ok(r.headers.get('permissions-policy').includes('camera=()'));
  }
  const health = await req('GET', '/api/health');
  assert.equal(health.data.schemaVersion, 3);
});

test('feedback: guest submit redacts contact, admin lists + deletes, guest blocked', async () => {
  const saved = await post('/api/feedback', {
    kind: 'result_wrong',
    message: 'Score wrong. En email student@example.com phone 9876543210',
    score: 77, level: 'very_high',
  });
  assert.equal(saved.status, 201, JSON.stringify(saved.data));
  assert.ok(!saved.data.feedback.message.includes('student@example.com'));
  assert.ok(!saved.data.feedback.message.includes('9876543210'));
  assert.equal(saved.data.feedback.score, 77);

  const guestList = await req('GET', '/api/admin/feedback');
  assert.equal(guestList.status, 401);

  const login = await post('/api/auth/login', { email: 'admin@offercheck.test', password: adminPassword });
  assert.equal(login.status, 200);
  const list = await req('GET', '/api/admin/feedback', { cookie: login.cookie });
  assert.equal(list.status, 200);
  assert.ok(list.data.feedback.some((f) => f.id === saved.data.feedback.id));

  const del = await req('DELETE', '/api/admin/feedback/' + saved.data.feedback.id, { cookie: login.cookie });
  assert.equal(del.status, 200);
  const afterDel = await req('GET', '/api/admin/feedback', { cookie: login.cookie });
  assert.ok(!afterDel.data.feedback.some((f) => f.id === saved.data.feedback.id));
});

test('feedback validation: bad kind, empty, oversize, bad score rejected', async () => {
  for (const body of [
    { kind: 'spam', message: 'hi' },
    { kind: 'other', message: '   ' },
    { kind: 'other', message: 'x'.repeat(1001) },
    { kind: 'other', message: 'hi', score: 101 },
    { kind: 'other', message: 'hi', score: 1.5 },
    { kind: 'other', message: 'hi', level: 'scam' },
  ]) {
    const r = await post('/api/feedback', body);
    assert.equal(r.status, 400, JSON.stringify(body).slice(0, 60));
  }
});

test('feedback rate limit: 11th in a minute is 429 (per-IP bucket)', async () => {
  // Earlier tests used some of this IP's feedback bucket; fill to the limit.
  let saw429 = false;
  for (let i = 0; i < 15 && !saw429; i += 1) {
    const r = await post('/api/feedback', { kind: 'suggestion', message: 'rate limit probe ' + i });
    if (r.status === 429) saw429 = true;
    else assert.equal(r.status, 201);
  }
  assert.ok(saw429, 'expected a 429 within 15 feedback posts');
});

test('unknown page 404s; API still 404s as JSON', async () => {
  assert.equal((await req('GET', '/no-such-page')).status, 404);
  const api = await req('GET', '/api/nope');
  assert.equal(api.status, 404);
  assert.ok(api.data.error);
});
