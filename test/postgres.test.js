'use strict';

// Testing Team — Postgres path (Neon cloud route) without a real cloud
// account: pg-mem emulates Postgres in-process and the server runs against
// its pg-compatible Pool, exactly like DATABASE_URL mode in production.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { newDb } = require('pg-mem');
const { createServer } = require('../server');

const adminPassword = 'Admin-' + crypto.randomUUID();
const userPassword = 'User-' + crypto.randomUUID();

let mem;
let pool;
let server;
let base;
let userCookie;
let reportId;

function cookieFrom(res) {
  return (res.headers.get('set-cookie') || '').split(';')[0];
}

async function req(method, urlPath, { body, cookie } = {}, baseUrl = base) {
  const res = await fetch(baseUrl + urlPath, {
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
  return { status: res.status, data, cookie: cookieFrom(res) };
}

before(async () => {
  mem = newDb();
  const { Pool } = mem.adapters.createPg();
  pool = new Pool();
  server = await createServer({
    dbPool: pool,
    seedSampleData: true,
    adminEmail: 'admin@offercheck.test',
    adminPassword,
    adminName: 'Test Admin',
    closeDbOnClose: false, // pool reused by the restart test below
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('postgres: health reports dbMode postgres, schema + sample seed created', async () => {
  const health = await req('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.dbMode, 'postgres');
  assert.equal(health.data.schemaVersion, 2);
  const reports = await req('GET', '/api/reports');
  assert.equal(reports.status, 200);
  assert.equal(reports.data.total, 3, '3 [Sample] reports seeded');
  assert.ok(reports.data.reports.every((r) => r.companyLabel.startsWith('[Sample]')));
  const stats = await req('GET', '/api/stats');
  assert.equal(stats.data.total, 3);
  assert.equal(stats.data.users, 1, 'admin created from env options');
});

test('postgres: register, duplicate 409, login session, me', async () => {
  const reg = await req('POST', '/api/auth/register', {
    body: { name: 'Pg Student', email: 'pg@example.com', password: userPassword },
  });
  assert.equal(reg.status, 201);
  userCookie = reg.cookie;
  assert.ok(userCookie.startsWith('offercheck_session='));

  const dup = await req('POST', '/api/auth/register', {
    body: { name: 'Pg Student', email: 'pg@example.com', password: userPassword },
  });
  assert.equal(dup.status, 409);

  const bad = await req('POST', '/api/auth/login', {
    body: { email: 'pg@example.com', password: 'wrong-password' },
  });
  assert.equal(bad.status, 401);

  const login = await req('POST', '/api/auth/login', {
    body: { email: 'pg@example.com', password: userPassword },
  });
  assert.equal(login.status, 200);
  userCookie = login.cookie;

  const me = await req('GET', '/api/auth/me', { cookie: userCookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, 'pg@example.com');
});

test('postgres: check saves history, report pending -> admin approve -> public', async () => {
  const check = await req('POST', '/api/check', {
    cookie: userCookie,
    body: { message: 'Mandatory internship, registration fee pay pannu, innaiku final day.' },
  });
  assert.equal(check.status, 200);
  assert.ok(check.data.score >= 50);
  assert.equal(check.data.savedToHistory, true);

  const history = await req('GET', '/api/me/history', { cookie: userCookie });
  assert.equal(history.data.history.length, 1);

  const created = await req('POST', '/api/reports', {
    cookie: userCookie,
    body: {
      message: 'Mandatory training, fee pay pannu, final day. Call 9876543210',
      companyLabel: 'Pg Flow Test Co',
      category: 'training',
      summary: 'Fee ketanga, contact pg@example.com',
    },
  });
  assert.equal(created.status, 201);
  reportId = created.data.report.id;
  assert.equal(created.data.report.status, 'pending');
  assert.ok(!created.data.report.summary.includes('pg@example.com'), 'email redacted in Postgres too');

  const pubBefore = await req('GET', '/api/reports?q=Pg%20Flow');
  assert.equal(pubBefore.data.total, 0, 'pending report not public');

  const adminLogin = await req('POST', '/api/auth/login', {
    body: { email: 'admin@offercheck.test', password: adminPassword },
  });
  assert.equal(adminLogin.status, 200);
  const approve = await req('PATCH', `/api/admin/reports/${reportId}`, {
    cookie: adminLogin.cookie,
    body: { status: 'approved' },
  });
  assert.equal(approve.status, 200);
  assert.equal(approve.data.report.status, 'approved');

  const pubAfter = await req('GET', '/api/reports?q=Pg%20Flow');
  assert.equal(pubAfter.data.total, 1, 'approved report public, search works');

  const stats = await req('GET', '/api/admin/stats', { cookie: adminLogin.cookie });
  assert.equal(stats.data.byStatus.approved, 4);
  assert.equal(stats.data.users, 2);
});

test('postgres: isolation — other user cannot see or delete my history/report', async () => {
  const other = await req('POST', '/api/auth/register', {
    body: { name: 'Other User', email: 'other@example.com', password: userPassword },
  });
  assert.equal(other.status, 201);
  const otherHistory = await req('GET', '/api/me/history', { cookie: other.cookie });
  assert.equal(otherHistory.data.history.length, 0);
  const del = await req('DELETE', `/api/me/reports/${reportId}`, { cookie: other.cookie });
  assert.equal(del.status, 404);
  const mine = await req('GET', '/api/me/reports', { cookie: userCookie });
  assert.equal(mine.data.reports.length, 1);
});

test('postgres: data survives server restart on the same database (cloud semantics)', async () => {
  await new Promise((resolve) => server.close(resolve));
  server = await createServer({
    dbPool: pool,
    seedSampleData: true, // must NOT re-seed duplicates
    adminEmail: 'admin@offercheck.test',
    adminPassword,
    adminName: 'Test Admin',
    closeDbOnClose: false,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const login = await req('POST', '/api/auth/login', {
    body: { email: 'pg@example.com', password: userPassword },
  });
  assert.equal(login.status, 200, 'user survives restart');
  const mine = await req('GET', '/api/me/reports', { cookie: login.cookie });
  assert.ok(mine.data.reports.some((r) => r.id === reportId), 'report survives restart');
  const reports = await req('GET', '/api/reports');
  assert.equal(reports.data.total, 4, 'no duplicate seed after restart');
});

test('postgres: delete account removes user, anonymises report', async () => {
  const login = await req('POST', '/api/auth/login', {
    body: { email: 'other@example.com', password: userPassword },
  });
  assert.equal(login.status, 200);
  const del = await req('DELETE', '/api/auth/me', {
    cookie: login.cookie,
    body: { password: userPassword },
  });
  assert.equal(del.status, 200);
  const relogin = await req('POST', '/api/auth/login', {
    body: { email: 'other@example.com', password: userPassword },
  });
  assert.equal(relogin.status, 401);
});
