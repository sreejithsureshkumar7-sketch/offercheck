# OfferCheck — Check before you pay (by CodeQor)

**Live: https://offercheck-codeqor.onrender.com** (deployed by Sreejith himself,
23 Dec 2026, Neon Postgres + Render free). The real-world upgrade, the
English/Tamil language upgrade and the developer-grade redesign below are
built + tested locally and are **not pushed/deployed yet** — owner approval
required before they go live.

## Developer-grade redesign (23 Dec 2026, night)

Owner feedback: the app looked AI-made. UI/UX Designer Team first
(DESIGN.md §14: reference analysis of real verification/fintech tools +
design system), then Frontend implemented across every screen.

- Flat white surfaces, 1px borders, **no gradients, no shadows/glow, no
  pill buttons/badges, no score circle, no emoji icons** (inline SVG
  line-icon brand mark instead).
- One purpose-chosen primary colour — deep teal-green `#0e5a4d`
  ("checked before you pay", 8.11:1 on white) — plus neutral greys and
  semantic risk colours only (success/warning/high/danger).
- Plain header bar with segmented English | தமிழ் control, hairline step
  list, rectangular 44px+ buttons, divider-row signals/reports, outlined
  status chips, flat score block + thin meter, bordered stat cells.
- Dark mode added (`prefers-color-scheme`), AA contrast verified in both
  schemes; accessibility, PWA, English/தமிழ் and all features preserved;
  no backend/schema change.
- New automated design guard (`npm run test:design`, 6 tests) scans
  `public/` for gradients, shadows, emoji icons, pill radius and the old
  blue palette so the AI look cannot creep back.

## Language — English and Tamil only (23 Dec 2026, night)

Owner instruction: full English and Tamil only, no Tanglish, no other
language; change only language. Design: DESIGN.md §13.

- Switcher **English | தமிழ்** at the top of every page (home, Privacy,
  Terms, About). First visit follows the browser language (`ta` → Tamil,
  otherwise English); the choice is remembered on the device.
- Every user-visible string is in both languages from one shared dictionary
  (`public/i18n.js`, 384 keys): screens, buttons, forms, errors,
  empty/loading/offline/wake-up states, trust pages, feedback, admin
  labels, share text, verification templates, samples and meta/title.
- Server-generated check text (signals, checklist, score explanation,
  level labels, disclaimer) and server messages respect the selected
  language (`Accept-Language`, or `lang` in body/query; default English).
  Tamil-script offer messages are detected as well as English ones.
- No Tanglish option or user-visible Tanglish strings; an automated
  language audit test (`npm run test:language`) checks EN/TA key
  completeness, the two-option switcher, and Tanglish markers in
  `public/` + server messages. User-written content (company name,
  summary, feedback) is shown as written.
- No database change: schema stays v3, existing Neon data untouched.
  Saved history/reports re-render labels in the selected language.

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

## Real-world upgrade (23 Dec 2026 evening, local — not yet deployed)

Owner: *"Ippa ready panna rendu application vanthu real world use pannura
maari maathu"*. UI/UX Designer Team designed first (DESIGN.md §12), then
Frontend/Backend/Database built to it, Testing verified.

- **First open:** 3-step hero (paste → signals → verify), big checker CTA,
  guest-free trust line, wake-up banner when free hosting is slow
  ("Server ezhundhukudhu… first open konjam time aagum"), offline banner
  (checking honestly needs the server), retry for reports/stats.
- **Trust:** real `/privacy`, `/terms`, `/about` pages (what is/isn't
  stored, never labels a company a scam, fair to honest paid courses,
  export/delete account). Feedback form is the contact route — no invented
  contact email; owner may publish one later.
- **Shareability:** WhatsApp share + copy summary + native share for the
  result (summary only, never the pasted message), meta description,
  Open Graph/Twitter, canonical, favicon + app icons, `robots.txt`
  (API disallowed), `sitemap.xml`.
- **PWA:** installable manifest (192/512 PNG + SVG icons, standalone),
  service-worker offline shell (pages/CSS/JS/icons only — API never
  cached), install button only when the browser offers it.
- **Security:** stronger CSP (worker/manifest/connect self,
  frame-ancestors none), Permissions-Policy, COOP, HSTS in production,
  per-IP rate limits (auth 30, check 120, report 30, feedback 10 per
  minute), input size limits incl. feedback (1000 chars, kind allow-list).
- **Accessibility:** 48px tap targets, 17px body text, visible focus,
  labels everywhere, result heading focus + aria-live, meter aria,
  reduced-motion, large-text/zoom-friendly fluid layout.
- **App value:** 3 samples (incl. OTP/APK critical), "Score eppadi
  varudhu?" explanation, shareable summary, "Result wrong-a?" + general
  feedback (redacted, admin review/delete), official verification links
  (AICTE Internship Portal, MCA, PIB, cybercrime.gov.in, Sanchar Saathi).
- **Database:** schema **v3**, additive only — new `feedback` table;
  existing Neon users/reports/checks untouched. Export now includes
  feedback; account delete anonymises feedback too.
- **Honest limits:** Render free still sleeps (~15 min idle, first open
  slow — banner explains it, data safe in Neon). No paid services added.
  Offline = shell only, checking needs server. Phone visual check is
  still the owner's; not claimed by the team.

## Complete feature list

### Checker (guest + logged-in)
- Paste offer message and/or tick simple questions (English/Tamil) → 0–100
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
  public/privacy.html / terms.html / about.html — trust pages
  public/manifest.webmanifest + sw.js + icon.svg/png — installable PWA shell
  public/robots.txt + sitemap.xml — SEO
  public/i18n.js     Language — shared English/Tamil dictionary (browser + server)
  public/app.js      Frontend — vanilla JS, textContent-only rendering (no innerHTML)
  public/styles.css  Frontend — DESIGN.md tokens as CSS variables, mobile-first
  test/api.test.js   Testing — SQLite suite: logic, API, auth, moderation, CRUD, export
  test/postgres.test.js Testing — Postgres suite via pg-mem (no cloud account needed)
  test/realworld.test.js Testing — trust pages, PWA/SEO, headers, feedback, rate limit
  test/language.test.js Testing — EN/TA completeness, switcher, Tanglish audit, TA check
  test/design.test.js   Testing — design guard: flat, one primary, no AI-look elements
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

## Database schema (v3, migrations run automatically on start)

- `users(id, name, email UNIQUE, password_hash, role user|admin, created_at)`
- `sessions(id, user_id FK, token_hash UNIQUE, created_at, expires_at)`
- `reports(id, created_at, company_label, category, score, level,
  signals_json, summary, user_id FK NULL, status pending|approved|rejected)`
- `saved_checks(id, user_id FK, created_at, score, level, level_label,
  signals_json, checklist_json)`
- `feedback(id, created_at, kind, message, score, level, user_id FK NULL)`
  — v3, additive; message redacted (emails/phones removed).
- `schema_migrations(version, applied_at)` — v1→v2 added
  `reports.user_id` + `reports.status`; v3 adds `feedback`. All additive,
  existing Neon data keeps working.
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

Result on 23 Dec 2026 (developer-grade redesign): **49 tests, 49 pass, 0 fail**
— SQLite suite 20/20 (`npm run test:sqlite`) + Postgres suite 6/6
(`npm run test:postgres`, pg-mem in-process Postgres) + real-world suite
8/8 (`npm run test:realworld`: trust pages, share/PWA/SEO files, security
headers, feedback submit/redact/admin/delete, validation, rate-limit 429)
+ language suite 9/9 (`npm run test:language`: EN/TA key completeness,
Tamil-script check, Tanglish audit, switcher, guest check/samples/errors/
feedback in both languages) + design suite 6/6 (`npm run test:design`:
no gradients/shadows/emoji/pills/old palette, primary + semantic tokens,
SVG brand mark, dark-mode tokens).
Production smoke locally (`NODE_ENV=production`, PORT): health, home,
privacy/terms/about, manifest, service worker, robots, sitemap, icon all
200; HSTS + CSP present; guest check scored correctly.
Covered: scoring logic (incl. critical override, negation, Tamil-script samples),
health/homepage/CSP/seed data, guest check, wrong input (400/413/415),
cross-site Origin block, register validation + duplicate email, login/logout,
guest/non-admin rejection (401/403), full flow (register → check → history →
report pending → admin approve → public → edit → pending → reject → delete),
cross-user isolation, anonymous report + admin delete, change password,
my-data export, delete account, admin stats/users, invalid filters, limit
clamping, SQL-injection-safe search, CSV export, XSS-inert storage,
no-`innerHTML` + every-button-wired + DESIGN.md/CSS token match, and
persistence across a real server restart with a file database.

**Not yet verified:** Sreejith's own phone/browser visual check of the
upgrade (install prompt, WhatsApp share, offline shell on his phone).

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

Approve push + deploy of these upgrades to the live Render service (see
DEPLOY.md "Upgrade deploy"), then phone-test: English/தமிழ் switcher,
first-open wake banner, WhatsApp share, install prompt, feedback,
privacy/terms/about. Optional: publish a public contact email for the
About page (feedback form is the contact route until then).
