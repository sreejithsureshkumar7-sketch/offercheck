'use strict';

// Backend Team — complete project, deploy-ready, NOT deployed yet.
// Database: DATABASE_URL set -> cloud Postgres (Neon, data safe on free
// hosting); unset -> local SQLite file for dev/tests. One async DB interface.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { scoreOffer } = require('./lib/scoring');
const { createDb } = require('./lib/db');
const auth = require('./lib/auth');
const { translate, normalizeLang } = require('./public/i18n');

const PUBLIC_DIR = path.join(__dirname, 'public');
const STATIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8', cache: 'no-cache' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8', cache: 'no-cache' },
  '/privacy': { file: 'privacy.html', type: 'text/html; charset=utf-8', cache: 'no-cache' },
  '/terms': { file: 'terms.html', type: 'text/html; charset=utf-8', cache: 'no-cache' },
  '/about': { file: 'about.html', type: 'text/html; charset=utf-8', cache: 'no-cache' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8', cache: 'no-cache' },
  '/i18n.js': { file: 'i18n.js', type: 'text/javascript; charset=utf-8', cache: 'no-cache' },
  '/styles.css': { file: 'styles.css', type: 'text/css; charset=utf-8', cache: 'no-cache' },
  '/sw.js': { file: 'sw.js', type: 'text/javascript; charset=utf-8', cache: 'no-cache' },
  '/manifest.webmanifest': { file: 'manifest.webmanifest', type: 'application/manifest+json; charset=utf-8', cache: 'public, max-age=3600' },
  '/icon.svg': { file: 'icon.svg', type: 'image/svg+xml', cache: 'public, max-age=86400' },
  '/icon-192.png': { file: 'icon-192.png', type: 'image/png', cache: 'public, max-age=86400' },
  '/icon-512.png': { file: 'icon-512.png', type: 'image/png', cache: 'public, max-age=86400' },
  '/robots.txt': { file: 'robots.txt', type: 'text/plain; charset=utf-8', cache: 'public, max-age=3600' },
  '/sitemap.xml': { file: 'sitemap.xml', type: 'application/xml; charset=utf-8', cache: 'public, max-age=3600' },
};
const FEEDBACK_KINDS = new Set(['result_wrong', 'helpful', 'suggestion', 'problem', 'other']);
const MAX_BODY = 32 * 1024;
const CATEGORIES = new Set(['internship', 'training', 'job', 'course', 'other']);
const LEVELS = new Set(['fewer', 'verify', 'high', 'very_high']);
const STATUSES = new Set(['pending', 'approved', 'rejected']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Language: English or Tamil only. Client sends Accept-Language; API callers
// may also pass lang in the JSON body or ?lang= query. Default English.
function resolveLang(req, url, body) {
  return normalizeLang(body && body.lang) ||
    normalizeLang(url && url.searchParams.get('lang')) ||
    normalizeLang(req && req.headers['accept-language']) || 'en';
}
const tr = (lang, key) => translate(lang, key);

function sendJson(res, status, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function setSecurityHeaders(res, { hsts = false } = {}) {
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
    "connect-src 'self'; worker-src 'self'; manifest-src 'self'; font-src 'self'; " +
    "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (hsts) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) { tooLarge = true; return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(Object.assign(new Error('server.bodyTooLarge'), { status: 413, i18nKey: 'server.bodyTooLarge' }));
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(Object.assign(new Error('server.invalidJson'), { status: 400, i18nKey: 'server.invalidJson' }));
      }
    });
    req.on('error', reject);
  });
}

function validateCheckInput(body) {
  if (!body || typeof body !== 'object') return 'server.bodyObject';
  const message = body.message == null ? '' : body.message;
  if (typeof message !== 'string') return 'server.messageText';
  if (message.length > 5000) return 'server.messageTooLong';
  const answers = body.answers == null ? {} : body.answers;
  if (typeof answers !== 'object' || Array.isArray(answers)) return 'server.answersObject';
  for (const v of Object.values(answers)) {
    if (typeof v !== 'boolean') return 'server.answersBoolean';
  }
  if (!message.trim() && !Object.values(answers).some(Boolean)) {
    return 'server.pasteOrTick';
  }
  return null;
}

function validateCredentials(body, { requireName = false } = {}) {
  if (!body || typeof body !== 'object') return 'server.bodyObject';
  if (requireName && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 60)) {
    return 'server.nameLength';
  }
  if (typeof body.email !== 'string' || !EMAIL_RE.test(body.email.trim())) return 'server.validEmail';
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) {
    return 'server.passwordLength';
  }
  return null;
}

function csvEscape(value) {
  const s = String(value == null ? '' : value);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function createServer(options = {}) {
  const databaseUrl = options.databaseUrl || process.env.DATABASE_URL || '';
  const dbPath = options.dbPath || process.env.DB_PATH || path.join(__dirname, 'data', 'app.db');
  if (!databaseUrl && !options.dbPool && dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  // Sample [Sample] reports only when explicitly switched on.
  const seedSampleData = options.seedSampleData != null
    ? options.seedSampleData === true
    : process.env.SEED_SAMPLE_DATA === 'true';
  const db = await createDb({ dbPath, databaseUrl, dbPool: options.dbPool, seedSampleData });
  const sessionDays = Number(options.sessionDays || process.env.SESSION_DAYS) || 7;
  const cookieSecure = options.cookieSecure != null
    ? options.cookieSecure
    : (process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production');

  // Optional first admin, created from environment only (never hardcoded).
  const adminEmail = options.adminEmail || process.env.ADMIN_EMAIL;
  const adminPassword = options.adminPassword || process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword && !(await db.getUserByEmail(adminEmail))) {
    await db.createUser({
      name: options.adminName || process.env.ADMIN_NAME || 'Admin',
      email: adminEmail,
      passwordHash: auth.hashPassword(adminPassword),
      role: 'admin',
    });
  }

  // Rate limits per IP + bucket (per minute, in-memory): one heavy user
  // cannot block everyone else. IP is used only in memory, never stored.
  const buckets = new Map();
  function rateLimited(kind, limit, req) {
    const ip = String((req && req.socket && req.socket.remoteAddress) || 'unknown');
    const key = kind + ':' + ip;
    const now = Date.now();
    let arr = buckets.get(key) || [];
    arr = arr.filter((t) => now - t <= 60_000);
    if (arr.length >= limit) { buckets.set(key, arr); return true; }
    arr.push(now);
    buckets.set(key, arr);
    if (buckets.size > 5000) { // bound memory on a public host
      for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > 60_000) buckets.delete(k);
    }
    return false;
  }

  async function currentUser(req) {
    const token = auth.parseCookies(req).offercheck_session;
    if (!token) return null;
    return db.getSessionUser(auth.hashToken(token));
  }

  async function startSession(res, userId) {
    const token = auth.newSessionToken();
    const expiresAt = new Date(Date.now() + sessionDays * 24 * 60 * 60 * 1000).toISOString();
    await db.createSession(userId, auth.hashToken(token), expiresAt);
    return { 'Set-Cookie': auth.sessionCookie(token, sessionDays * 24 * 60 * 60, cookieSecure) };
  }

  const server = http.createServer(async (req, res) => {
    setSecurityHeaders(res, { hsts: cookieSecure });
    const url = new URL(req.url, 'http://127.0.0.1');
    const pathname = url.pathname;
    const method = req.method;
    let lang = resolveLang(req, url);

    try {
      if (method === 'GET' && STATIC_FILES[pathname]) {
        const { file, type, cache } = STATIC_FILES[pathname];
        const content = fs.readFileSync(path.join(PUBLIC_DIR, file));
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': content.length, 'Cache-Control': cache || 'no-cache' });
        res.end(content);
        return;
      }

      if (!pathname.startsWith('/api/')) return sendJson(res, 404, { error: tr(lang, 'server.notFound') });

      // CSRF guard: mutating requests with an Origin must come from this host.
      if (method !== 'GET' && req.headers.origin) {
        const originHost = new URL(req.headers.origin).host;
        if (originHost !== req.headers.host) return sendJson(res, 403, { error: tr(lang, 'server.crossSite') });
      }

      const user = await currentUser(req);
      const requireUser = () => {
        if (!user) { sendJson(res, 401, { error: tr(lang, 'server.loginRequired') }); return false; }
        return true;
      };
      const requireAdmin = () => {
        if (!user) { sendJson(res, 401, { error: tr(lang, 'server.loginRequired') }); return false; }
        if (user.role !== 'admin') { sendJson(res, 403, { error: tr(lang, 'server.adminOnly') }); return false; }
        return true;
      };

      async function jsonBody() {
        if (!String(req.headers['content-type'] || '').includes('application/json')) {
          throw Object.assign(new Error('server.contentType'), { status: 415, i18nKey: 'server.contentType' });
        }
        const body = await readJsonBody(req);
        lang = resolveLang(req, url, body);
        return body;
      }

      // ---- health ----
      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, app: 'OfferCheck', dbMode: db.mode, schemaVersion: db.schemaVersion, time: new Date().toISOString() });
      }

      // ---- auth ----
      if (method === 'POST' && pathname === '/api/auth/register') {
        if (rateLimited('auth', 30, req)) return sendJson(res, 429, { error: tr(lang, 'server.rateLimit') });
        const body = await jsonBody();
        const invalid = validateCredentials(body, { requireName: true });
        if (invalid) return sendJson(res, 400, { error: tr(lang, invalid) });
        if (await db.getUserByEmail(body.email.trim())) {
          return sendJson(res, 409, { error: tr(lang, 'server.emailExists') });
        }
        const created = await db.createUser({
          name: body.name.trim(),
          email: body.email.trim(),
          passwordHash: auth.hashPassword(body.password),
        });
        return sendJson(res, 201, { user: created }, await startSession(res, created.id));
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        if (rateLimited('auth', 30, req)) return sendJson(res, 429, { error: tr(lang, 'server.rateLimit') });
        const body = await jsonBody();
        const invalid = validateCredentials(body);
        if (invalid) return sendJson(res, 400, { error: tr(lang, invalid) });
        const row = await db.getUserByEmail(body.email.trim());
        if (!row || !auth.verifyPassword(body.password, row.password_hash)) {
          return sendJson(res, 401, { error: tr(lang, 'server.wrongCredentials') });
        }
        return sendJson(res, 200, { user: await db.getUserById(row.id) }, await startSession(res, row.id));
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        const token = auth.parseCookies(req).offercheck_session;
        if (token) await db.deleteSession(auth.hashToken(token));
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.clearSessionCookie(cookieSecure) });
      }

      if (method === 'GET' && pathname === '/api/auth/me') {
        if (!user) return sendJson(res, 401, { error: tr(lang, 'server.notLoggedIn') });
        const { sessionId, ...publicUser } = user;
        return sendJson(res, 200, { user: publicUser });
      }

      if (method === 'POST' && pathname === '/api/auth/change-password') {
        if (!requireUser()) return;
        const body = await jsonBody();
        if (typeof body.currentPassword !== 'string' || typeof body.newPassword !== 'string' ||
            body.newPassword.length < 8 || body.newPassword.length > 128) {
          return sendJson(res, 400, { error: tr(lang, 'server.newPasswordLength') });
        }
        const row = await db.getUserByEmail(user.email);
        if (!auth.verifyPassword(body.currentPassword, row.password_hash)) {
          return sendJson(res, 401, { error: tr(lang, 'server.currentPasswordWrong') });
        }
        await db.updatePassword(user.id, auth.hashPassword(body.newPassword));
        const token = auth.parseCookies(req).offercheck_session;
        await db.deleteOtherSessions(user.id, auth.hashToken(token));
        return sendJson(res, 200, { ok: true, message: tr(lang, 'server.passwordChanged') });
      }

      if (method === 'DELETE' && pathname === '/api/auth/me') {
        if (!requireUser()) return;
        const body = await jsonBody();
        const row = await db.getUserByEmail(user.email);
        if (typeof body.password !== 'string' || !auth.verifyPassword(body.password, row.password_hash)) {
          return sendJson(res, 401, { error: tr(lang, 'server.deletePasswordWrong') });
        }
        await db.deleteUser(user.id);
        return sendJson(res, 200, { ok: true, message: tr(lang, 'server.accountDeleted') }, { 'Set-Cookie': auth.clearSessionCookie(cookieSecure) });
      }

      // ---- checker ----
      if (method === 'POST' && pathname === '/api/check') {
        if (rateLimited('check', 120, req)) return sendJson(res, 429, { error: tr(lang, 'server.rateLimit') });
        const body = await jsonBody();
        const invalid = validateCheckInput(body);
        if (invalid) return sendJson(res, 400, { error: tr(lang, invalid) });
        const result = scoreOffer({ message: body.message || '', answers: body.answers || {}, lang });
        let historyId = null;
        if (user) historyId = (await db.saveCheck(user.id, result)).id;
        return sendJson(res, 200, { ...result, historyId, savedToHistory: !!user });
      }

      // ---- my dashboard ----
      if (method === 'GET' && pathname === '/api/me/history') {
        if (!requireUser()) return;
        return sendJson(res, 200, { history: await db.listChecks(user.id, url.searchParams.get('limit')) });
      }
      const historyMatch = pathname.match(/^\/api\/me\/history\/([\w-]+)$/);
      if (historyMatch && method === 'GET') {
        if (!requireUser()) return;
        const item = await db.getCheck(user.id, historyMatch[1]);
        if (!item) return sendJson(res, 404, { error: tr(lang, 'server.historyNotFound') });
        return sendJson(res, 200, { item });
      }
      if (historyMatch && method === 'DELETE') {
        if (!requireUser()) return;
        if (!(await db.deleteCheck(user.id, historyMatch[1]))) return sendJson(res, 404, { error: tr(lang, 'server.historyNotFound') });
        return sendJson(res, 200, { ok: true });
      }

      if (method === 'GET' && pathname === '/api/me/reports') {
        if (!requireUser()) return;
        const mine = await db.listMyReports(user.id);
        for (const r of mine) r.note = tr(lang, 'reports.note');
        return sendJson(res, 200, { reports: mine });
      }
      const myReportMatch = pathname.match(/^\/api\/me\/reports\/([\w-]+)$/);
      if (myReportMatch && method === 'PATCH') {
        if (!requireUser()) return;
        const body = await jsonBody();
        const category = CATEGORIES.has(body.category) ? body.category : null;
        if (!category) return sendJson(res, 400, { error: tr(lang, 'server.invalidCategory') });
        const updated = await db.updateMyReport(user.id, myReportMatch[1], {
          companyLabel: typeof body.companyLabel === 'string' ? body.companyLabel.slice(0, 80) : '',
          category,
          summary: typeof body.summary === 'string' ? body.summary.slice(0, 500) : '',
        });
        if (!updated) return sendJson(res, 404, { error: tr(lang, 'server.reportNotFound') });
        updated.note = tr(lang, 'reports.note');
        return sendJson(res, 200, { report: updated, message: tr(lang, 'server.reportUpdated') });
      }
      if (myReportMatch && method === 'DELETE') {
        if (!requireUser()) return;
        if (!(await db.deleteMyReport(user.id, myReportMatch[1]))) return sendJson(res, 404, { error: tr(lang, 'server.reportNotFound') });
        return sendJson(res, 200, { ok: true });
      }

      if (method === 'GET' && pathname === '/api/me/export') {
        if (!requireUser()) return;
        const { sessionId, ...publicUser } = user;
        const data = {
          exportedAt: new Date().toISOString(),
          user: publicUser,
          history: await db.listChecks(user.id, 100),
          reports: await db.listMyReports(user.id),
          feedback: await db.listMyFeedback(user.id),
        };
        const body = JSON.stringify(data, null, 2);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="offercheck-my-data.json"',
          'Content-Length': Buffer.byteLength(body),
        });
        return res.end(body);
      }

      // ---- reports (public + create) ----
      if (method === 'POST' && pathname === '/api/reports') {
        if (rateLimited('report', 30, req)) return sendJson(res, 429, { error: tr(lang, 'server.rateLimit') });
        const body = await jsonBody();
        const invalid = validateCheckInput(body);
        if (invalid) return sendJson(res, 400, { error: tr(lang, invalid) });
        const result = scoreOffer({ message: body.message || '', answers: body.answers || {}, lang });
        const category = CATEGORIES.has(body.category) ? body.category : 'internship';
        const report = await db.insertReport({
          userId: user ? user.id : null,
          companyLabel: typeof body.companyLabel === 'string' ? body.companyLabel.slice(0, 80) : '',
          category,
          score: result.score,
          level: result.level,
          signalIds: result.signals.map((s) => s.id),
          summary: typeof body.summary === 'string' ? body.summary.slice(0, 500) : '',
          status: 'pending',
        });
        report.note = tr(lang, 'reports.note');
        return sendJson(res, 201, {
          saved: true, report, ...result,
          message: tr(lang, 'server.reportSaved'),
        });
      }

      if (method === 'GET' && pathname === '/api/reports') {
        const risk = url.searchParams.get('risk') || '';
        if (risk && !LEVELS.has(risk)) return sendJson(res, 400, { error: tr(lang, 'server.invalidRisk') });
        const listed = await db.listReports({
          q: (url.searchParams.get('q') || '').slice(0, 100),
          risk,
          status: 'approved',
          limit: url.searchParams.get('limit'),
          offset: url.searchParams.get('offset'),
        });
        for (const r of listed.reports) r.note = tr(lang, 'reports.note');
        return sendJson(res, 200, listed);
      }

      if (method === 'GET' && pathname === '/api/reports/export.csv') {
        const { reports } = await db.listReports({ status: 'approved', limit: 50, offset: 0 });
        const lines = ['created_at,company_label,category,score,level,signals,summary,status'];
        for (const r of reports) {
          lines.push([r.createdAt, r.companyLabel, r.category, r.score, r.level, r.signals.join('|'), r.summary, r.status]
            .map(csvEscape).join(','));
        }
        const body = lines.join('\n');
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="offercheck-reports.csv"',
          'Content-Length': Buffer.byteLength(body),
        });
        return res.end(body);
      }

      if (method === 'GET' && pathname === '/api/stats') {
        return sendJson(res, 200, await db.stats({ status: 'approved' }));
      }

      // ---- feedback ("result wrong-a?" + contact/feedback route) ----
      if (method === 'POST' && pathname === '/api/feedback') {
        if (rateLimited('feedback', 10, req)) return sendJson(res, 429, { error: tr(lang, 'server.rateLimit') });
        const body = await jsonBody();
        if (!body || typeof body !== 'object') return sendJson(res, 400, { error: tr(lang, 'server.bodyObject') });
        if (!FEEDBACK_KINDS.has(body.kind)) return sendJson(res, 400, { error: tr(lang, 'server.invalidFeedbackKind') });
        if (typeof body.message !== 'string' || !body.message.trim()) return sendJson(res, 400, { error: tr(lang, 'server.feedbackEmpty') });
        if (body.message.length > 1000) return sendJson(res, 400, { error: tr(lang, 'server.feedbackTooLong') });
        let score = null;
        if (body.score != null) {
          if (!Number.isInteger(body.score) || body.score < 0 || body.score > 100) return sendJson(res, 400, { error: tr(lang, 'server.invalidScore') });
          score = body.score;
        }
        const level = body.level == null ? null : body.level;
        if (level !== null && !LEVELS.has(level)) return sendJson(res, 400, { error: tr(lang, 'server.invalidLevel') });
        const saved = await db.insertFeedback({
          userId: user ? user.id : null, kind: body.kind,
          message: body.message.trim(), score, level,
        });
        return sendJson(res, 201, { saved: true, feedback: saved, message: tr(lang, 'server.feedbackSaved') });
      }

      // ---- admin / moderation ----
      if (method === 'GET' && pathname === '/api/admin/reports') {
        if (!requireAdmin()) return;
        const status = url.searchParams.get('status') || 'pending';
        if (!STATUSES.has(status) && status !== 'all') return sendJson(res, 400, { error: tr(lang, 'server.invalidStatusFilter') });
        const risk = url.searchParams.get('risk') || '';
        if (risk && !LEVELS.has(risk)) return sendJson(res, 400, { error: tr(lang, 'server.invalidRisk') });
        const adminListed = await db.listReports({
          q: (url.searchParams.get('q') || '').slice(0, 100),
          risk,
          status: status === 'all' ? '' : status,
          limit: url.searchParams.get('limit'),
          offset: url.searchParams.get('offset'),
        });
        for (const r of adminListed.reports) r.note = tr(lang, 'reports.note');
        return sendJson(res, 200, adminListed);
      }
      const adminReportMatch = pathname.match(/^\/api\/admin\/reports\/([\w-]+)$/);
      if (adminReportMatch && method === 'PATCH') {
        if (!requireAdmin()) return;
        const body = await jsonBody();
        if (!STATUSES.has(body.status)) return sendJson(res, 400, { error: tr(lang, 'server.statusValues') });
        const updated = await db.setReportStatus(adminReportMatch[1], body.status);
        if (!updated) return sendJson(res, 404, { error: tr(lang, 'server.reportNotFound') });
        updated.note = tr(lang, 'reports.note');
        return sendJson(res, 200, { report: updated });
      }
      if (adminReportMatch && method === 'DELETE') {
        if (!requireAdmin()) return;
        if (!(await db.deleteReport(adminReportMatch[1]))) return sendJson(res, 404, { error: tr(lang, 'server.reportNotFound') });
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'GET' && pathname === '/api/admin/users') {
        if (!requireAdmin()) return;
        return sendJson(res, 200, { users: await db.listUsers() });
      }
      if (method === 'GET' && pathname === '/api/admin/feedback') {
        if (!requireAdmin()) return;
        return sendJson(res, 200, { feedback: await db.listFeedback(url.searchParams.get('limit')) });
      }
      const adminFeedbackMatch = pathname.match(/^\/api\/admin\/feedback\/([\w-]+)$/);
      if (adminFeedbackMatch && method === 'DELETE') {
        if (!requireAdmin()) return;
        if (!(await db.deleteFeedback(adminFeedbackMatch[1]))) return sendJson(res, 404, { error: tr(lang, 'server.feedbackNotFound') });
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'GET' && pathname === '/api/admin/stats') {
        if (!requireAdmin()) return;
        return sendJson(res, 200, await db.stats({ status: '' }));
      }

      return sendJson(res, 404, { error: tr(lang, 'server.notFound') });
    } catch (err) {
      if (err.code === '23505' || /UNIQUE constraint/i.test(err.message || '')) {
        return sendJson(res, 409, { error: tr(lang, 'server.emailExists') });
      }
      const status = err.status || 500;
      if (status === 500) console.error('Server error:', err.message);
      const errorText = status === 500 ? tr(lang, 'server.serverError')
        : tr(lang, err.i18nKey || 'server.serverError');
      if (!res.headersSent) sendJson(res, status, { error: errorText });
    }
  });

  server.on('close', () => {
    if (options.closeDbOnClose === false) return;
    Promise.resolve(db.close()).catch(() => { /* already closed */ });
  });
  server.dbMode = db.mode;
  return server;
}

if (require.main === module) {
  try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* no .env file; defaults apply */ }
  const port = Number(process.env.PORT) || 4173;
  const host = process.env.HOST || '127.0.0.1';
  (async () => {
    let server;
    try {
      server = await createServer({});
    } catch (err) {
      // Never print the connection string or password. Code only.
      const code = /^[A-Za-z0-9_]+$/.test(err.code || '') ? ` (${err.code})` : '';
      console.error(`OfferCheck could not start${code}: please check the database connection.`);
      console.error('If DATABASE_URL is set, check the Neon pooled connection string is correct');
      console.error('and pasted into the Render environment. For a local run, remove DATABASE_URL.');
      process.exit(1);
    }
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use. Run with another port, e.g. PORT=4174 node server.js`);
        process.exit(1);
      }
      throw err;
    });
    const shutdown = () => server.close(() => process.exit(0));
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
    server.listen(port, host, () => {
      console.log(`OfferCheck running at http://${host}:${port} (database: ${server.dbMode})`);
    });
  })();
}

module.exports = { createServer };
