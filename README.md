# OfferCheck — Pay panna munnadi check pannu (by CodeQor)

**Complete project, deploy-ready. Not published/deployed yet — Sreejith (Owner) approval is required before anything goes public.**

Built 23 December 2026 by Sreejith's Full Stack Developer Company Team
(Manager: Muse; Project Manager, Research, Audit, Technical, UI/UX Designer,
Frontend, Backend, Database, Developer and Testing teams).
Owner corrections applied: "Prototype vadam complete project" (complete project
only) and "UI and UX designer team irukanum, avanga design pannanum"
(UI/UX team designed first — see DESIGN.md).

Owner instruction: *"Project vathu Ippa current ha enna problem athu solve panna num"*
— the project must solve a current, real problem.

## The problem chosen

**Students receiving "mandatory internship/training — pay a fee — final day"
messages, and not knowing whether it is genuine, a fairly-labelled paid
course, or a fee trap.**

- Who has it: college students who need an internship certificate, final-year
  students and freshers in Chennai/India, especially under a college deadline.
- Sreejith's own Dec 2026 experience: three such messages in one month
  (a "mandatory" training form with a fee, two "final day" shortlist messages
  claiming a college-linked Microsoft training with a fee, and a "mandatory
  orientation" with a high stipend claim where students reported
  slot-booking fees afterwards). Each time, the check was done manually.
  OfferCheck turns that manual check into a reusable tool.
- **Fairness rule:** OfferCheck never calls any named company a "scam".
  It scores *risk signals in the message* and gives *verification steps*.
  A paid course that is honestly labelled as a course is not treated as wrong;
  hiding a fee behind the word "internship" is the trap it flags.

### Evidence (researched 23 Dec 2026)

- PIB Fact Check (12 July 2026) flagged a circulating Google Form claiming a
  2-month internship "approved by MSME & MCA" as FAKE:
  https://www.caclubindia.com/news/msme-mca-internship-claim-false-pib-advises-citizens-not-to-share-personal-information-26659.asp
- News18 (24 May 2026): internship promising ₹23,000/month asked ₹1,594 as
  "internship fees" before onboarding; many users reported similar offers:
  https://www.news18.com/viral/internship-mil-gyi-guys-woman-claims-company-asked-her-to-pay-rs-1594-before-joining-internet-says-stay-away-ws-l-10109059.html
- LinkedIn research reported 10–12 Dec 2026 (2,000 professionals in India):
  34% had fallen for a job scam, 54% agreed AI makes scams harder to spot:
  https://timesofindia.indiatimes.com/technology/tech-news/one-in-three-indian-professionals-has-fallen-for-a-job-scam-and-the-fear-of-looking-gullible-keeps-them-quiet/articleshow/136589724.cms
- Student-safety guide (14 Dec 2026) on fake internships and fee scams,
  including the AICTE benchmark — AICTE's National Internship Portal is free
  for registration/application/certificate, and anyone charging to apply
  through it is flagged by AICTE:
  https://www.edtechreview.in/trends-insights/insights/digital-arrest-fake-internships-and-fee-scams-a-students-guide-to-staying-safe/
- Chennai case reported Oct 2025: final-year students promised ₹15,000/month
  internship, then asked ₹2,000 by UPI for a "police clearance certificate"
  (reported second-hand from Dinamalar; treat as a reported case):
  https://www.devitlearn.com/blog/how-to-spot-a-fake-internship-offer

### Other current problems compared (and why not chosen first)

| Problem | Evidence | Why not first |
|---|---|---|
| Illegal loan-app harassment | Parliament answer 21 July 2026: 87 illegal loan apps blocked; RBI Digital Lending Directions 2025. https://sansad.in/getFile/annex/271/AU231_N1FxHq.pdf?source=pqars | Severe, but legally/financially sensitive for a first MVP. Good Phase 2 module. |
| Graduate employability / placement-readiness gap | Unstop Talent Report 2026: 84% of undergraduates had no job offer at survey time. https://www.moneycontrol.com/education/your-degree-may-not-be-enough-to-get-jobs-anymore-here-s-how-ai-skills-are-rewriting-india-s-hiring-rules-article-14099497.html/amp | Real but diffuse, crowded market (Unstop/Internshala), impact hard to prove in one MVP. |
| Student distress / missing counselling | Supreme Court task-force survey reported 29 Sep 2026 (preliminary, non-representative). https://www.thehindu.com/news/national/nine-per-cent-of-students-report-suicidal-thoughts-finds-supreme-court-appointed-panels-survey/article71522815.ece | Needs professional safeguarding; not a safe standalone student-team MVP. |

### Why it does not duplicate Sreejith's existing projects

Audit checked Student Notes Hub, Student Attendance Check, Madha Attendance
(MASC), Arivu AI, CodeQor, LegalEase, EventMediaHub, portfolio, placement-cell
material and internship application tracking. None does paste-an-offer risk
analysis, structured signals, verification steps or community pattern reports.
It complements his Placement Cell Secretary role and fits as a CodeQor product
("OfferCheck by CodeQor"), without becoming another chatbot (Arivu AI) or a
legal-document tool (LegalEase).

## Complete feature list

### Checker (guest + logged-in)
- Paste offer message and/or tick Tanglish-friendly questions → 0–100
  risk-signal score, level (Fewer signals / Verify carefully / High caution /
  Very high caution), per-signal explanation, verification checklist.
- Signals: fee before joining (+30), personal UPI/QR (+20),
  mandatory/selected without applying (+15), final-day urgency (+12),
  guaranteed job/high stipend (+12), WhatsApp/Gmail-only contact (+12),
  no official website/address (+10), vague role (+8), borrowed
  college/government name (+8); critical: OTP/bank/Aadhaar asked (+30),
  install APK/remote app (+25) — critical forces at least "High caution".
  Positive: official domain (−10), college confirmed (−15), no fee (−5).
  Negations handled ("no fee", "fee illa"). Sample messages + Clear.
- Copy-paste verification templates (to company, to placement cell/HOD).
- "Already paid?" rescue steps (1930 tel: link, cybercrime.gov.in, bank).

### Accounts
- Register / login / logout. Passwords hashed with scrypt + per-user salt;
  sessions are random tokens in an HttpOnly SameSite=Lax cookie, only the
  token hash is stored; 7-day expiry (configurable).
- Guest checking always works without an account; logged-in checks are
  saved to personal history automatically.

### User dashboard
- Check history list + detail + delete.
- My reports list with status (pending/approved/rejected), edit
  (editing returns the report to moderation), delete.
- Change password (other sessions logged out), export my data (JSON),
  delete account with password confirmation (history deleted, reports
  anonymised).

### Reports + moderation
- Save report (guest or logged-in): signals + score only — never the raw
  message; emails/phones in summary redacted server-side; server recomputes
  the score (client-sent score ignored).
- New/edited reports start **pending**; only **approved** reports appear in
  the public list, stats and CSV export. All labelled
  "user-reported, unverified".
- Public search + risk filter + pagination (Load more), stats dashboard,
  approved-reports CSV export.
- Admin panel: moderation queue with status filter/search, approve / reject /
  back-to-pending / delete, admin stats, registered-users list.
  First admin is created from `ADMIN_EMAIL`/`ADMIN_PASSWORD` in your own
  `.env` (never hardcoded; see `.env.example`).

### UI/UX design (Designer Team first, Frontend built to it)
- `DESIGN.md`: principles, user flows, wireframes for every screen,
  colour system with WCAG AA contrast ratios, typography/spacing/radius/
  shadow tokens, component specs, responsive breakpoints (360→1280),
  accessibility checklist, Testing verification checklist.
- CSS implements the tokens as `:root` variables; `--warn` was darkened to
  `#8a5a12` (5.91:1) after the design audit found the old amber failed AA.
  46px tap targets, visible focus, skip link, aria-live result, meter with
  aria values, reduced-motion support, loading/empty/error states.

## Architecture

```
current-problem-project/
  server.js          Backend — node:http API, auth, validation, rate limits, security headers
  lib/scoring.js     Developer — pure risk-signal scoring logic
  lib/db.js          Database — one async interface: cloud Postgres (Neon) when
                     DATABASE_URL is set, local SQLite (node:sqlite) otherwise
  lib/auth.js        Backend — scrypt password hashing, session tokens/cookies
  public/index.html  Frontend — all screens (checker, auth, dashboard, admin, reports)
  public/app.js      Frontend — vanilla JS, textContent-only rendering (no innerHTML)
  public/styles.css  Frontend — DESIGN.md tokens as CSS variables, mobile-first
  test/api.test.js   Testing — SQLite suite: logic, API, auth, moderation, CRUD, export
  test/postgres.test.js Testing — Postgres suite via pg-mem (no cloud account needed)
  render.yaml        Deploy — Render Blueprint (Neon DATABASE_URL via dashboard)
  Dockerfile         Deploy — production image, npm ci --omit=dev
  DEPLOY.md          Deploy — Tanglish Neon + Render free-route guide
  DESIGN.md          UI/UX Designer Team — design system + screens + verification checklist
  .env.example       Configuration template (no real secrets)
  data/app.db        Runtime SQLite database (gitignored, created on start)
```

One production dependency: `pg` (Postgres driver for the Neon cloud route).
Everything else is Node built-ins (`node:http`, `node:sqlite`, `node:crypto`,
`node:test`, global `fetch`). `pg-mem` is a devDependency for Postgres tests.

## Database schema (v2, migrations run automatically on start)

- `users(id, name, email UNIQUE, password_hash, role user|admin, created_at)`
- `sessions(id, user_id FK, token_hash UNIQUE, created_at, expires_at)`
- `reports(id, created_at, company_label, category, score, level,
  signals_json, summary, user_id FK NULL, status pending|approved|rejected)`
- `saved_checks(id, user_id FK, created_at, score, level, level_label,
  signals_json, checklist_json)`
- `schema_migrations(version, applied_at)` — v1→v2 migration adds
  `reports.user_id` + `reports.status` to existing databases.
- Seed: 3 clearly-labelled `[Sample]` approved reports only when
  `SEED_SAMPLE_DATA=true` and the DB is empty (production keeps it `false`).
- Same schema v2 in both dialects; Postgres migration is idempotent
  (checks `information_schema`, creates only what is missing), so every
  restart against the same Neon database is safe. Timestamps are ISO text,
  JSON columns are JSON text in both modes.
- Deliberately absent from reports: raw message, name, phone, email, IP.

**Database modes:** `DATABASE_URL` set → cloud Postgres (Neon; SSL on,
pool max 5 for the free tier) and data survives free-host sleep/restart.
Unset → local SQLite file `data/app.db` for dev/tests.
`/api/health` reports `dbMode` (`postgres`/`sqlite`) without connection details.

**Backup:** Neon keeps the cloud data (use Neon branches/backups on paid
plans; free tier has limited restore). Local SQLite: stop the server and
copy `data/app.db`. In-app exports (my-data JSON, approved-reports CSV)
work in both modes.

## How to run (local)

```bash
cd ~/workspace/full-stack-developer-company/current-problem-project
node server.js
```

Open **http://127.0.0.1:4173** (port busy? `PORT=4174 node server.js`).
First time: `npm install` (for the `pg` driver). Local run binds
`127.0.0.1` and uses SQLite unless `DATABASE_URL` is set.

Optional config: copy `.env.example` to `.env` and set your own values —
including `ADMIN_EMAIL`/`ADMIN_PASSWORD` to create your admin account on
first start, then register/login normally. Never commit a real `.env`.

## Tests

```bash
npm test
```

Result on 23 Dec 2026: **26 tests, 26 pass, 0 fail** — SQLite suite 20/20
(`npm run test:sqlite`) + Postgres suite 6/6 (`npm run test:postgres`,
pg-mem in-process Postgres: schema/seed, register/login/session, save
check, report pending → admin approve → public, isolation, stats,
restart persistence, delete account).
Covered: scoring logic (incl. critical override, Tanglish negation),
health/homepage/CSP/seed data, guest check, wrong input (400/413/415),
cross-site Origin block, register validation + duplicate email, login/logout,
guest/non-admin rejection (401/403), full flow (register → check → history →
report pending → admin approve → public → edit → pending → reject → delete),
cross-user isolation, anonymous report + admin delete, change password,
my-data export, delete account, admin stats/users, invalid filters, limit
clamping, SQL-injection-safe search, CSV export, XSS-inert storage,
no-`innerHTML` + every-button-wired + DESIGN.md/CSS token match, and
persistence across a real server restart with a file database.

Manual smoke test also passed: server on 127.0.0.1:4173, health OK,
schema v2, seeded sample stats/reports served, clean shutdown.
**Not yet verified:** Sreejith's own phone/browser visual check.

## Deploy ready — cloud database free route (23 Dec 2026)

Owner chose: **"Cloud database free route ready pannu, data safe"**.
See **DEPLOY.md** for the full Tanglish step-by-step guide.
Ready in this package: Postgres adapter (Neon, SSL, small pool),
production `HOST=0.0.0.0` bind, `Secure` session cookie behind HTTPS,
`/api/health` with `dbMode`, `render.yaml` Render Blueprint
(`npm ci --omit=dev`, `DATABASE_URL`/`ADMIN_*` via dashboard only),
`Dockerfile`, sample seed off in production. Wrong `DATABASE_URL` fails
startup with a clear log and never prints the secret.

**Limits (honest):** Neon free = 1 GB storage/project, 100 CU-hours/month,
scales to zero (data kept, first query slower). Render free app sleeps
after ~15 min idle (first open ~1 min) — but data is in Neon, so accounts,
saved checks and reports survive sleep/restart/redeploy. Nothing is
deployed until Sreejith creates the Neon project, pastes the pooled
connection string into Render himself, and approves deploy.

## Next decision for Sreejith

Create the free Neon project + Render service per DEPLOY.md (his accounts,
his secrets, typed only into dashboards), then phone-test the live link.
