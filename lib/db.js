'use strict';

// Database Team layer — one async interface, two adapters:
//   * DATABASE_URL set  -> cloud Postgres (Neon free route; data survives
//     free-host sleep/restart/redeploy because it lives in Neon, not the host)
//   * DATABASE_URL unset -> local SQLite file (node:sqlite) for dev/tests
// Privacy: reports never store the raw message, name, phone, email or IP.
// Accounts store only name, email, password hash.

const crypto = require('node:crypto');

const SCHEMA_VERSION = 3; // v3: additive feedback table (real-world upgrade)

function redact(text, maxLen = 500) {
  return String(text || '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g, '[phone]')
    .replace(/\d{9,}/g, '[number]')
    .slice(0, maxLen);
}

const SAMPLE_REPORTS = [
  {
    companyLabel: '[Sample] Example Training Co',
    category: 'training',
    score: 77,
    level: 'very_high',
    signals: ['fee_before_joining', 'mandatory_selected', 'urgency_pressure', 'personal_payment', 'college_name_claim'],
    summary: '[Sample data] Mandatory training, a registration fee was asked, with a final-day payment deadline.',
  },
  {
    companyLabel: '[Sample] Demo Internship Offer',
    category: 'internship',
    score: 42,
    level: 'high',
    signals: ['fee_before_joining', 'unofficial_contact'],
    summary: '[Sample data] A certificate fee was asked, with WhatsApp-only contact.',
  },
  {
    companyLabel: '[Sample] Normal College Drive',
    category: 'internship',
    score: 0,
    level: 'fewer',
    signals: ['official_domain', 'college_confirmed', 'no_fee_stated'],
    summary: '[Sample data] The college placement cell confirmed it, with no fee.',
  },
];

// ---------- shared row mapping ----------
function parseJson(value) {
  return typeof value === 'string' ? JSON.parse(value) : value;
}
function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role, createdAt: row.created_at };
}
function checkRow(r) {
  return {
    id: r.id, createdAt: r.created_at, score: Number(r.score), level: r.level,
    levelLabel: r.level_label, signals: parseJson(r.signals_json),
    checklist: parseJson(r.checklist_json),
  };
}
function reportRow(r) {
  return {
    id: r.id, createdAt: r.created_at, companyLabel: r.company_label,
    category: r.category, score: Number(r.score), level: r.level,
    signals: parseJson(r.signals_json), summary: r.summary,
    status: r.status, mine: undefined,
    note: 'User-reported, unverified',
  };
}
function safeLimit(limit, fallback, max) {
  return Math.max(1, Math.min(max, Number(limit) || fallback));
}
function isoDaysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

// Generic implementation over a tiny query executor so both dialects share
// behaviour. `q(sql, params)` returns { rows, rowCount } with $1..$n
// placeholders (translated for SQLite). `tx(fn)` runs fn(q) in a transaction.
function buildDb({ mode, q, tx, close }) {
  async function createUser({ name, email, passwordHash, role = 'user' }) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const cleanEmail = String(email).toLowerCase();
    await q('INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, name, cleanEmail, passwordHash, role, createdAt]);
    return { id, name, email: cleanEmail, role, createdAt };
  }

  async function getUserByEmail(email) {
    const { rows } = await q('SELECT * FROM users WHERE email = $1', [String(email).toLowerCase()]);
    return rows[0] || null;
  }

  async function getUserById(id) {
    const { rows } = await q('SELECT id, name, email, role, created_at FROM users WHERE id = $1', [id]);
    return rows[0] ? publicUser(rows[0]) : null;
  }

  async function listUsers() {
    const { rows } = await q('SELECT id, name, email, role, created_at FROM users ORDER BY created_at ASC');
    return rows.map(publicUser);
  }

  async function updatePassword(userId, passwordHash) {
    await q('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, userId]);
  }

  async function deleteUser(userId) {
    await tx(async (tq) => {
      await tq('DELETE FROM sessions WHERE user_id = $1', [userId]);
      await tq('DELETE FROM saved_checks WHERE user_id = $1', [userId]);
      await tq('UPDATE reports SET user_id = NULL WHERE user_id = $1', [userId]);
      await tq('UPDATE feedback SET user_id = NULL WHERE user_id = $1', [userId]);
      await tq('DELETE FROM users WHERE id = $1', [userId]);
    });
  }

  async function createSession(userId, tokenHash, expiresAt) {
    const id = crypto.randomUUID();
    await q('INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)',
      [id, userId, tokenHash, new Date().toISOString(), expiresAt]);
    return id;
  }

  async function getSessionUser(tokenHash) {
    const { rows } = await q(`
      SELECT u.id, u.name, u.email, u.role, u.created_at, s.id AS session_id, s.expires_at
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1
    `, [tokenHash]);
    const row = rows[0];
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await q('DELETE FROM sessions WHERE id = $1', [row.session_id]);
      return null;
    }
    return { ...publicUser(row), sessionId: row.session_id };
  }

  async function deleteSession(tokenHash) {
    await q('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }

  async function deleteOtherSessions(userId, keepTokenHash) {
    await q('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [userId, keepTokenHash]);
  }

  async function saveCheck(userId, result) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await q(`
      INSERT INTO saved_checks (id, user_id, created_at, score, level, level_label, signals_json, checklist_json)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [id, userId, createdAt, result.score, result.level, result.levelLabel,
      JSON.stringify(result.signals), JSON.stringify(result.checklist)]);
    return { id, createdAt };
  }

  async function listChecks(userId, limit = 50) {
    const { rows } = await q(
      'SELECT * FROM saved_checks WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
      [userId, safeLimit(limit, 50, 100)]);
    return rows.map(checkRow);
  }

  async function getCheck(userId, checkId) {
    const { rows } = await q('SELECT * FROM saved_checks WHERE id = $1 AND user_id = $2', [checkId, userId]);
    return rows[0] ? checkRow(rows[0]) : null;
  }

  async function deleteCheck(userId, checkId) {
    const { rowCount } = await q('DELETE FROM saved_checks WHERE id = $1 AND user_id = $2', [checkId, userId]);
    return rowCount > 0;
  }

  async function insertReport({ userId = null, companyLabel, category, score, level, signalIds, summary, status = 'pending' }) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await q(`
      INSERT INTO reports (id, created_at, company_label, category, score, level, signals_json, summary, user_id, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [id, createdAt, redact(companyLabel).slice(0, 80), category, score, level,
      JSON.stringify(signalIds), redact(summary), userId, status]);
    return getReportById(id);
  }

  async function getReportById(id) {
    const { rows } = await q('SELECT * FROM reports WHERE id = $1', [id]);
    return rows[0] ? reportRow(rows[0]) : null;
  }

  function reportFilter({ q: search = '', risk = '', status = 'approved' }) {
    const where = [];
    const params = [];
    const ph = () => `$${params.length + 1}`;
    if (status) { where.push(`status = ${ph()}`); params.push(status); }
    if (search) {
      const escaped = String(search).replace(/[%_\\]/g, '\\$&');
      const like = mode === 'postgres' ? 'ILIKE' : 'LIKE';
      const p1 = ph(); params.push(`%${escaped}%`);
      const p2 = ph(); params.push(`%${escaped}%`);
      where.push(`(company_label ${like} ${p1} OR summary ${like} ${p2})`);
    }
    if (risk) { where.push(`level = ${ph()}`); params.push(risk); }
    return { whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
  }

  async function listReports({ q: search = '', risk = '', status = 'approved', limit = 20, offset = 0 } = {}) {
    const lim = safeLimit(limit, 20, 50);
    const off = Math.max(0, Number(offset) || 0);
    const { whereSql, params } = reportFilter({ q: search, risk, status });
    const countRes = await q(`SELECT COUNT(*) AS c FROM reports ${whereSql}`, params);
    const total = Number(countRes.rows[0].c);
    const { rows } = await q(
      `SELECT * FROM reports ${whereSql} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, lim, off]);
    return { total, limit: lim, offset: off, reports: rows.map(reportRow) };
  }

  async function listMyReports(userId) {
    const { rows } = await q('SELECT * FROM reports WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return rows.map(reportRow);
  }

  async function updateMyReport(userId, reportId, { companyLabel, category, summary }) {
    // Editing sends the report back to moderation (status pending).
    const { rowCount } = await q(`
      UPDATE reports SET company_label = $1, category = $2, summary = $3, status = 'pending'
      WHERE id = $4 AND user_id = $5
    `, [redact(companyLabel).slice(0, 80), category, redact(summary), reportId, userId]);
    return rowCount > 0 ? getReportById(reportId) : null;
  }

  async function deleteMyReport(userId, reportId) {
    const { rowCount } = await q('DELETE FROM reports WHERE id = $1 AND user_id = $2', [reportId, userId]);
    return rowCount > 0;
  }

  async function setReportStatus(reportId, status) {
    const { rowCount } = await q('UPDATE reports SET status = $1 WHERE id = $2', [status, reportId]);
    return rowCount > 0 ? getReportById(reportId) : null;
  }

  async function deleteReport(reportId) {
    const { rowCount } = await q('DELETE FROM reports WHERE id = $1', [reportId]);
    return rowCount > 0;
  }

  // Feedback ("result wrong-a?" / suggestions). Message redacted like reports;
  // never stores raw offer message, IP, or contact details.
  async function insertFeedback({ userId = null, kind, message, score = null, level = null }) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await q(`
      INSERT INTO feedback (id, created_at, kind, message, score, level, user_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [id, createdAt, kind, redact(message, 1000),
      score == null ? null : Number(score), level || null, userId]);
    const { rows } = await q('SELECT * FROM feedback WHERE id = $1', [id]);
    return feedbackRow(rows[0]);
  }
  function feedbackRow(r) {
    return { id: r.id, createdAt: r.created_at, kind: r.kind, message: r.message,
      score: r.score == null ? null : Number(r.score), level: r.level };
  }
  async function listFeedback(limit = 50) {
    const { rows } = await q('SELECT * FROM feedback ORDER BY created_at DESC LIMIT $1',
      [safeLimit(limit, 50, 100)]);
    return rows.map(feedbackRow);
  }
  async function listMyFeedback(userId) {
    const { rows } = await q('SELECT * FROM feedback WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return rows.map(feedbackRow);
  }
  async function deleteFeedback(id) {
    const { rowCount } = await q('DELETE FROM feedback WHERE id = $1', [id]);
    return rowCount > 0;
  }

  async function stats({ status = 'approved' } = {}) {
    const where = status ? 'WHERE status = $1' : '';
    const params = status ? [status] : [];
    const count = async (sql, p) => Number((await q(sql, p)).rows[0].c);
    const total = await count(`SELECT COUNT(*) AS c FROM reports ${where}`, params);
    const byLevel = {};
    for (const row of (await q(`SELECT level, COUNT(*) AS c FROM reports ${where} GROUP BY level`, params)).rows) {
      byLevel[row.level] = Number(row.c);
    }
    const byStatus = {};
    for (const row of (await q('SELECT status, COUNT(*) AS c FROM reports GROUP BY status')).rows) {
      byStatus[row.status] = Number(row.c);
    }
    const signalCounts = {};
    for (const row of (await q(`SELECT signals_json FROM reports ${where}`, params)).rows) {
      for (const id of parseJson(row.signals_json)) signalCounts[id] = (signalCounts[id] || 0) + 1;
    }
    const topSignals = Object.entries(signalCounts).sort((a, b) => b[1] - a[1])
      .slice(0, 5).map(([id, count]) => ({ id, count }));
    const dateWhere = (days) => ({
      sql: `SELECT COUNT(*) AS c FROM reports ${where ? `${where} AND` : 'WHERE'} created_at >= $${params.length + 1}`,
      p: [...params, isoDaysAgo(days)],
    });
    const d7 = dateWhere(7);
    const d30 = dateWhere(30);
    const last7Days = await count(d7.sql, d7.p);
    const last30Days = await count(d30.sql, d30.p);
    const users = await count('SELECT COUNT(*) AS c FROM users', []);
    return { total, byLevel, byStatus, topSignals, last7Days, last30Days, users };
  }

  return {
    mode,
    createUser, getUserByEmail, getUserById, listUsers, updatePassword, deleteUser,
    createSession, getSessionUser, deleteSession, deleteOtherSessions,
    saveCheck, listChecks, getCheck, deleteCheck,
    insertReport, getReportById, listReports, listMyReports, updateMyReport,
    deleteMyReport, setReportStatus, deleteReport, stats,
    insertFeedback, listFeedback, listMyFeedback, deleteFeedback,
    schemaVersion: SCHEMA_VERSION,
    close,
  };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS schema_migrations (
     version INTEGER PRIMARY KEY,
     applied_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sessions (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id),
     token_hash TEXT NOT NULL UNIQUE,
     created_at TEXT NOT NULL,
     expires_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS reports (
     id TEXT PRIMARY KEY,
     created_at TEXT NOT NULL,
     company_label TEXT NOT NULL DEFAULT '',
     category TEXT NOT NULL DEFAULT 'internship',
     score INTEGER NOT NULL,
     level TEXT NOT NULL,
     signals_json TEXT NOT NULL,
     summary TEXT NOT NULL DEFAULT '',
     user_id TEXT REFERENCES users(id),
     status TEXT NOT NULL DEFAULT 'approved'
   )`,
  `CREATE TABLE IF NOT EXISTS saved_checks (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id),
     created_at TEXT NOT NULL,
     score INTEGER NOT NULL,
     level TEXT NOT NULL,
     level_label TEXT NOT NULL,
     signals_json TEXT NOT NULL,
     checklist_json TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS feedback (
     id TEXT PRIMARY KEY,
     created_at TEXT NOT NULL,
     kind TEXT NOT NULL DEFAULT 'other',
     message TEXT NOT NULL DEFAULT '',
     score INTEGER,
     level TEXT,
     user_id TEXT REFERENCES users(id)
   )`,
  'CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_reports_level ON reports(level)',
  'CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status)',
  'CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_checks_user ON saved_checks(user_id, created_at)',
];

async function seedSamples(q) {
  const { rows } = await q('SELECT COUNT(*) AS c FROM reports');
  if (Number(rows[0].c) > 0) return;
  for (const s of SAMPLE_REPORTS) {
    await q(`
      INSERT INTO reports (id, created_at, company_label, category, score, level, signals_json, summary, user_id, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, 'approved')
    `, [crypto.randomUUID(), new Date().toISOString(), s.companyLabel, s.category,
      s.score, s.level, JSON.stringify(s.signals), s.summary]);
  }
}

// ---------- SQLite adapter (local dev / tests) ----------
function openDb(dbPath, { seedSampleData = false } = {}) {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') raw.exec('PRAGMA journal_mode = WAL;');
  raw.exec('PRAGMA busy_timeout = 5000;');
  raw.exec('PRAGMA foreign_keys = ON;');

  const toSqlite = (sql) => sql.replace(/\$\d+/g, '?');
  const q = async (sql, params = []) => {
    const stmt = raw.prepare(toSqlite(sql));
    if (/^\s*(SELECT|WITH)/i.test(sql)) {
      const rows = stmt.all(...params);
      return { rows, rowCount: rows.length };
    }
    const info = stmt.run(...params);
    return { rows: [], rowCount: Number(info.changes) };
  };
  const tx = async (fn) => {
    raw.exec('BEGIN');
    try {
      const out = await fn(q);
      raw.exec('COMMIT');
      return out;
    } catch (err) {
      raw.exec('ROLLBACK');
      throw err;
    }
  };

  const ready = (async () => {
    for (const stmt of SCHEMA_STATEMENTS) raw.exec(stmt);
    // v1 -> v2 for pre-existing local databases.
    const cols = raw.prepare('PRAGMA table_info(reports)').all().map((c) => c.name);
    if (!cols.includes('user_id')) raw.exec('ALTER TABLE reports ADD COLUMN user_id TEXT REFERENCES users(id)');
    if (!cols.includes('status')) raw.exec("ALTER TABLE reports ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'");
    await q('INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ($1, $2)',
      [SCHEMA_VERSION, new Date().toISOString()]);
    if (seedSampleData) await seedSamples(q);
  })();

  const db = buildDb({ mode: 'sqlite', q, tx, close: async () => raw.close() });
  db.ready = ready;
  return db;
}

// ---------- Postgres adapter (Neon cloud route) ----------
function postgresSsl(connectionString) {
  try {
    const url = new URL(connectionString);
    const host = url.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return false;
    // Neon (and any remote Postgres) requires TLS. The connection string
    // Sreejith copies from Neon already carries sslmode=require.
    return { rejectUnauthorized: true };
  } catch {
    return { rejectUnauthorized: true };
  }
}

async function openPostgresDb({ connectionString, pool: injectedPool, seedSampleData = false } = {}) {
  let pool = injectedPool;
  let ownPool = false;
  if (!pool) {
    if (!connectionString) throw new Error('DATABASE_URL is not set.');
    let parsed;
    try {
      parsed = new URL(connectionString);
    } catch {
      throw new Error('DATABASE_URL format is wrong. Paste the Neon pooled connection string exactly as given.');
    }
    if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
      throw new Error('DATABASE_URL must start with postgresql:// (Neon connection string).');
    }
    // We set SSL explicitly below; drop sslmode from the string so the pg
    // driver does not print its sslmode-alias security warning on every start.
    parsed.searchParams.delete('sslmode');
    const { Pool } = require('pg');
    pool = new Pool({
      connectionString: parsed.toString(),
      ssl: postgresSsl(connectionString),
      max: 5, // free-tier friendly: Neon pooled endpoint + small app pool
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    ownPool = true;
    pool.on('error', (err) => {
      console.error('Database pool error:', err.code || 'unknown');
    });
  }

  const q = async (sql, params = []) => {
    const res = await pool.query(sql, params);
    return { rows: res.rows, rowCount: res.rowCount == null ? res.rows.length : res.rowCount };
  };
  const tx = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const tq = async (sql, params = []) => {
        const res = await client.query(sql, params);
        return { rows: res.rows, rowCount: res.rowCount == null ? res.rows.length : res.rowCount };
      };
      const out = await fn(tq);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch { /* already rolled back */ }
      throw err;
    } finally {
      client.release();
    }
  };

  try {
    // Idempotent migration: only create what is missing, so every restart
    // against the same Neon database is safe.
    const existing = new Set(
      (await pool.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
      )).rows.map((r) => r.table_name));
    for (const stmt of SCHEMA_STATEMENTS) {
      const tableMatch = stmt.match(/CREATE TABLE IF NOT EXISTS (\w+)/);
      if (tableMatch && existing.has(tableMatch[1])) continue;
      await pool.query(stmt);
    }
    // v1 -> v2 columns for any pre-existing table.
    const reportCols = new Set(
      (await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'reports'"
      )).rows.map((r) => r.column_name));
    if (!reportCols.has('user_id')) {
      await pool.query('ALTER TABLE reports ADD COLUMN user_id TEXT REFERENCES users(id)');
    }
    if (!reportCols.has('status')) {
      await pool.query("ALTER TABLE reports ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'");
    }
    await q('INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING',
      [SCHEMA_VERSION, new Date().toISOString()]);
    if (seedSampleData) await seedSamples(q);
  } catch (err) {
    if (ownPool) { try { await pool.end(); } catch { /* ignore */ } }
    throw err;
  }

  const db = buildDb({
    mode: 'postgres',
    q,
    tx,
    close: async () => { await pool.end(); },
  });
  db.ready = Promise.resolve();
  return db;
}

// ---------- mode selection ----------
// DATABASE_URL set (or a pool injected by tests) -> Postgres (cloud, data safe).
// Otherwise -> local SQLite file. Sample seed only when explicitly true.
async function createDb(options = {}) {
  const seedSampleData = options.seedSampleData === true;
  const connectionString = options.databaseUrl || process.env.DATABASE_URL || '';
  if (options.dbPool || connectionString) {
    return openPostgresDb({ connectionString, pool: options.dbPool, seedSampleData });
  }
  const db = openDb(options.dbPath || ':memory:', { seedSampleData });
  await db.ready;
  return db;
}

module.exports = { openDb, openPostgresDb, createDb, redact, SCHEMA_VERSION };
