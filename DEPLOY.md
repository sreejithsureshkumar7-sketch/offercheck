# OfferCheck — Cloud Database Free Route Deploy Guide

Status: **live** — https://offercheck-codeqor.onrender.com (Sreejith himself
deployed 23 Dec 2026, Neon + Render free). The real-world upgrade
(privacy/terms/about, PWA, share, feedback, security — README/DESIGN §12)
and the English/Tamil language upgrade (DESIGN §13; no database change,
schema stays v3) are built + tested locally, **not pushed/deployed yet**.
Owner approval is required before push/deploy.

## Upgrade deploy (approval apram mattum)

1. Local commit already ready — Sreejith approve panna GitHub repo
   `offercheck`-ku push pannu (`.env`, `data/*.db`, `node_modules` push
   aagadhu — gitignore block panniruku).
2. Render service auto-deploy on irundha push apram deploy aagum; illa-na
   Render dashboard-la **Manual Deploy** click pannu. Env variables
   change theva illa (`DATABASE_URL`, `ADMIN_*` appadiye irukum).
3. Schema v3 migration automatic — pudhu `feedback` table mattum create
   aagum, existing Neon data (users/reports/checks) touch aagadhu.
4. Deploy apram check: `/api/health` la `schemaVersion: 3`,
   `/privacy` `/terms` `/about` open aagudha, phone-la install prompt /
   WhatsApp share / feedback work aagudha.
5. Problem vandha Render-la previous deploy-ku rollback pannu; database
   data safe (migration additive dhaan).

Free limits marala: Render free sleep aagum (first open slow — app ippo
"Server ezhundhukudhu" banner kaatum), Neon free data safe. Paid service
edhuvum add pannala.

## Eppadi work aagum

- App (website) **Render free**-la run aagum.
- Database **Neon free Postgres**-la irukum. Render sleep/restart/redeploy
  aanaalum **accounts, saved checks, reports delete aagadhu** — data Neon-la
  safe.
- `DATABASE_URL` set panna app automatic-a Postgres use pannum.
  Set pannala-na local SQLite use aagum (computer-la test panna).
- Health check `/api/health` la `dbMode: "postgres"` nu theriyum.
- Sample data production-la off (`SEED_SAMPLE_DATA=false`).

## Free limits (honest-a)

- **Neon free:** 1 GB storage/project, 100 CU-hours/month, use pannala-na
  database sleep aagum (data delete aagadhu, first query konjam slow).
  OfferCheck size-ku idhu podhum.
- **Render free:** 15 nimisham use pannala-na app sleep aagum, first open
  ~1 nimisham wait pannanum. Data safe, waiting mattum dhaan problem.
- Rendum ₹0. Card details kekka koodadhu; ketta stop panni Muse kitta sollu.

## Sreejith neeye panna vendiya steps

### Step 1 — Neon database create pannu (free)

1. Browser-la **neon.tech** open panni, un Google/GitHub account-la sign up pannu.
2. **Create project** — name `offercheck`, region Singapore (Asia) select pannu
   (Chennai-ku pakkam, fast-a irukum).
3. Project create aana apram **Connection string** kaatum.
   **Pooled connection** select pannu — host name-la `-pooler` nu irukanum.
4. Andha full string-a copy pannu. **Chat-la anupaadha, GitHub-layum podaatha.**
   Adhu un database password maari.

### Step 2 — GitHub repo ready pannu

1. GitHub-la pudhu repo create pannu, name `offercheck`.
2. Indha project files push pannu (Muse help pannum, nee approve panna).
   `.env`, `data/*.db`, `node_modules` push aagadhu — block panniyachu.

### Step 3 — Render-la deploy pannu

1. **render.com** open panni GitHub account-la login pannu.
2. **New → Blueprint** (illa Web Service) select panni `offercheck` repo connect pannu.
   `render.yaml` file iruka nala settings automatic-a varum.
3. Env variables ketkum podhu indha values set pannu:
   - `DATABASE_URL` — Step 1-la copy panna Neon pooled string paste pannu
   - `ADMIN_NAME` — un name
   - `ADMIN_EMAIL` — un email
   - `ADMIN_PASSWORD` — strong password neeye type pannu (chat-la sollaadha)
   - Meedhi values (`NODE_ENV`, `HOST`, `COOKIE_SECURE`,
     `SEED_SAMPLE_DATA=false`) automatic-a set aagum.
4. **Deploy** click pannu. Build `npm ci` run aagi, app start aagum.
5. Deploy mudinja apram Render oru link tharum
   (`offercheck-codeqor.onrender.com` maari).

### Step 4 — Check pannu

1. Link open panni `/api/health` add panni paaru —
   `{"ok":true,"dbMode":"postgres",...}` nu varanum.
2. Homepage open aaganum, offer message paste panni check panna score varanum.
3. Register + login pannu, report submit pannu.
4. Admin email/password-la login panni report approve pannu,
   public list-la theriyudha nu paaru.
5. Konjam neram vittu (sleep aana apram) thirumba open pannu —
   login/report data innum irukanum. Adhu dhaan data-safe proof.

## Phone test checklist (deploy apram Sreejith)

- [ ] Link phone-la open aagudha, design clear-a theriyudha
- [ ] Offer message paste panni check panna score varudha
- [ ] Register + login work aagudha
- [ ] Report submit panna admin-la theriyudha, approve panna public-la varudha
- [ ] Buttons ellaame respond pandradha, freeze aagala
- [ ] Sleep apram thirumba open panna data innum iruka

## Problem vandha

- App start aagala-na Render **Logs** paaru. `DATABASE_URL` wrong-na app
  clear-a sollum, secret print pannaadhu. Neon string pooled-a, full-a
  paste panniyacha nu check pannu.
- Password/connection string yaar kitta-yum, chat-layum share pannaadha.
  Leak aana Neon-la password reset panni pudhu string Render-la update pannu.
