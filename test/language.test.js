'use strict';

// Language audit (DESIGN.md §13): English and Tamil (Tamil script) only.
// - EN/TA dictionary key completeness, no empty strings
// - switcher offers exactly English + தமிழ், no Tanglish option
// - no Tanglish markers in public/ or server messages
// - guest check, samples, errors and feedback respect the selected language
// Note: detecting signals inside a pasted message is input handling, not app
// language; the app itself never replies in Tanglish.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('../server');
const { scoreOffer } = require('../lib/scoring');
const i18n = require('../public/i18n');

const ROOT = path.join(__dirname, '..');
const TAMIL = /[\u0B80-\u0BFF]/;
// Romanised-Tamil (Tanglish) markers that must never appear user-visible.
const TANGLISH = /\b(pannu|pannunga|panna|iruku|irukku|venum|sollu|sollunga|aagum|aagadhu|aachu|dhaan|konjam|apram|munnadi|ezhudhu|anupu|ketanga|theriyum|mudiyum|mudiyala|vandhu|paaru|podu|illa|enna|unga|enakku|idhu|adhu|indha|andha|eppadi|varum|irundha|kudunga|nandri|vanakkam|tanglish)\b/i;

let server;
let base;
before(async () => {
  server = await createServer({ dbPath: ':memory:', seedSampleData: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

async function req(method, urlPath, { body, headers = {} } = {}) {
  const res = await fetch(base + urlPath, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, data };
}
const post = (p, body, opts = {}) => req('POST', p, { body, ...opts });

test('dictionary: EN and TA have identical, non-empty keys', () => {
  const en = Object.keys(i18n.STRINGS.en).sort();
  const ta = Object.keys(i18n.STRINGS.ta).sort();
  assert.deepEqual(ta, en);
  assert.ok(en.length >= 300, `keys: ${en.length}`);
  for (const key of en) {
    assert.ok(i18n.STRINGS.en[key].trim(), `empty EN ${key}`);
    assert.ok(i18n.STRINGS.ta[key].trim(), `empty TA ${key}`);
    assert.ok(!TANGLISH.test(i18n.STRINGS.en[key]), `Tanglish in EN ${key}`);
    assert.ok(!TANGLISH.test(i18n.STRINGS.ta[key]), `Tanglish in TA ${key}`);
  }
  assert.deepEqual(i18n.LANGUAGES, ['en', 'ta']);
});

test('Tamil strings are Tamil script (except proper nouns/placeholders)', () => {
  const exempt = new Set(['auth.email', 'share.titleText', 'about.codeqorTitle']);
  for (const [key, value] of Object.entries(i18n.STRINGS.ta)) {
    if (exempt.has(key)) continue;
    assert.ok(TAMIL.test(value), `no Tamil script in ${key}: ${value.slice(0, 60)}`);
  }
});

test('no Tanglish markers in public/ or server messages', () => {
  const files = [
    ...fs.readdirSync(path.join(ROOT, 'public'))
      .filter((f) => /\.(html|js|css|webmanifest|txt|xml|svg)$/.test(f))
      .map((f) => path.join('public', f)),
    'server.js', path.join('lib', 'db.js'), path.join('lib', 'auth.js'),
  ];
  for (const file of files) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const hit = text.match(TANGLISH);
    assert.ok(!hit, `${file} contains Tanglish marker: ${hit && hit[0]}`);
  }
});

test('every page has exactly the English | தமிழ் switcher', async () => {
  for (const page of ['/', '/privacy', '/terms', '/about']) {
    const r = await req('GET', page);
    assert.equal(r.status, 200, page);
    const buttons = [...r.data.raw.matchAll(/data-lang-btn="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(buttons, ['en', 'ta'], page);
    assert.ok(r.data.raw.includes('>English</button>'), page);
    assert.ok(r.data.raw.includes('>தமிழ்</button>'), page);
    assert.ok(r.data.raw.includes('/i18n.js'), page);
    // Every data-i18n key used on the page exists in both languages.
    for (const m of r.data.raw.matchAll(/data-i18n(?:-placeholder|-aria|-value)?="([^"]+)"/g)) {
      assert.ok(i18n.STRINGS.en[m[1]] && i18n.STRINGS.ta[m[1]], `${page} key ${m[1]}`);
    }
  }
});

test('guest check in English and Tamil (signals, checklist, level, disclaimer)', async () => {
  const message = 'Congratulations, you are selected through your college. Mandatory training. ' +
    'Registration fee Rs 1594. Final day, pay now via UPI QR code. WhatsApp only.';
  const en = await post('/api/check', { message, answers: {}, lang: 'en' });
  assert.equal(en.status, 200);
  assert.equal(en.data.lang, 'en');
  assert.match(en.data.levelLabel, /caution/i);
  assert.ok(en.data.signals.length >= 4);
  assert.ok(en.data.signals.every((s) => !TAMIL.test(s.title + s.why + s.verify)));
  assert.match(en.data.disclaimer, /not a verdict/);

  const ta = await post('/api/check', { message, answers: {}, lang: 'ta' });
  assert.equal(ta.status, 200);
  assert.equal(ta.data.lang, 'ta');
  assert.equal(ta.data.score, en.data.score);
  assert.equal(ta.data.level, en.data.level);
  assert.ok(TAMIL.test(ta.data.levelLabel), ta.data.levelLabel);
  assert.ok(ta.data.signals.every((s) => TAMIL.test(s.title) && TAMIL.test(s.why) && TAMIL.test(s.verify)));
  assert.ok(ta.data.checklist.every((step) => TAMIL.test(step)));
  assert.ok(TAMIL.test(ta.data.disclaimer));
  // Fairness in both languages: never labels a company a scam.
  assert.ok(!/is a scam|are a scam/i.test(JSON.stringify(en.data)));
  assert.ok(ta.data.disclaimer.includes('மோசடி என்ற தீர்ப்பு அல்ல'));
});

test('language via Accept-Language header and query; default English', async () => {
  const body = { message: 'Registration fee Rs 500. Final day pay now.', answers: {} };
  const byHeader = await post('/api/check', body, { headers: { 'Accept-Language': 'ta' } });
  assert.equal(byHeader.data.lang, 'ta');
  assert.ok(TAMIL.test(byHeader.data.levelLabel));
  const byQuery = await post('/api/check?lang=ta', body);
  assert.equal(byQuery.data.lang, 'ta');
  const byDefault = await post('/api/check', body);
  assert.equal(byDefault.data.lang, 'en');
  const unsupported = await post('/api/check', { ...body, lang: 'fr' });
  assert.equal(unsupported.data.lang, 'en', 'no third language');
});

test('samples score the same in English and Tamil', () => {
  for (const key of ['sample.riskyText', 'sample.safeText', 'sample.criticalText']) {
    const en = scoreOffer({ message: i18n.STRINGS.en[key], lang: 'en' });
    const ta = scoreOffer({ message: i18n.STRINGS.ta[key], lang: 'ta' });
    assert.equal(ta.score, en.score, key);
    assert.equal(ta.level, en.level, key);
    assert.deepEqual(ta.signals.map((s) => s.id).sort(), en.signals.map((s) => s.id).sort(), key);
  }
});

test('server errors and feedback messages respect language', async () => {
  const emptyTa = await post('/api/check', { message: '', answers: {}, lang: 'ta' });
  assert.equal(emptyTa.status, 400);
  assert.ok(TAMIL.test(emptyTa.data.error), emptyTa.data.error);
  const emptyEn = await post('/api/check', { message: '', answers: {} });
  assert.match(emptyEn.data.error, /Paste the offer message/);

  const fbTa = await post('/api/feedback', { kind: 'suggestion', message: 'நல்ல செயலி', lang: 'ta' });
  assert.equal(fbTa.status, 201);
  assert.ok(TAMIL.test(fbTa.data.message), fbTa.data.message);
  const fbEn = await post('/api/feedback', { kind: 'suggestion', message: 'Good app' });
  assert.match(fbEn.data.message, /Feedback saved/);

  const loginTa = await req('GET', '/api/me/history', { headers: { 'Accept-Language': 'ta' } });
  assert.equal(loginTa.status, 401);
  assert.ok(TAMIL.test(loginTa.data.error), loginTa.data.error);
});

test('public reports note and share strings exist in both languages', async () => {
  const ta = await req('GET', '/api/reports?lang=ta');
  assert.equal(ta.status, 200);
  assert.ok(ta.data.reports.length >= 1, 'seeded sample reports');
  assert.ok(ta.data.reports.every((r) => TAMIL.test(r.note)), 'TA report note');
  const en = await req('GET', '/api/reports');
  assert.ok(en.data.reports.every((r) => r.note === 'User-reported, unverified'));
  for (const key of ['share.summary', 'share.signals', 'share.footer', 'templates.companyText', 'templates.collegeText']) {
    assert.ok(TAMIL.test(i18n.STRINGS.ta[key]), key);
    assert.ok(!TAMIL.test(i18n.STRINGS.en[key]), key);
  }
});
