# OfferCheck by CodeQor — UI/UX Design Specification

**Team:** UI/UX Designer Team, Full Stack Developer Company
**Owner:** Sreejith · **Manager:** Muse · **Date:** 23 December 2026
**Status:** Design for the COMPLETE version (register/login/logout, dashboard with
check history + my reports edit/delete, admin moderation, search/filter +
pagination, export, loading/empty/error states). Frontend Team builds exactly
to this document; Testing Team verifies against §11.
**Rule:** No publish/deploy without Sreejith's approval (company charter).

This design extends the existing local build (`public/index.html`,
`public/styles.css`, `public/app.js`). The current palette, card layout and
Tanglish voice already work, so they are kept and extended — §10 lists every
change from the current CSS and why.

---

## 1. Design principles

1. **Phone first, one thumb, one job per screen.** Students open this on a
   phone, often from a WhatsApp forward, often under a "final day" deadline.
   The checker is reachable with zero scrolling past marketing. No account is
   ever required to check a message.
2. **English or Tamil (Tamil script) only — see §13.** Short sentences,
   familiar words, one idea per line. No Tanglish (romanised Tamil) anywhere
   user-visible. Headings are actions, not nouns.
3. **Trust through honesty, not fear.** The score is *risk signals in the
   message*, never a verdict on a company. Copy never says "scam", "fraud",
   "fake company" about any named company. Level words are caution words:
   *Fewer signals / Verify carefully / High caution / Very high caution*.
   Every result screen repeats: "Score = message-la irukura risk signals oda
   total. Company pathina verdict illa."
4. **Fair to genuine paid courses.** A paid course honestly labelled as a
   course is not wrong. Design/copy must never imply "fee ketta = thappu";
   the trap is a fee hidden behind the word "internship". The verification
   templates ask questions; they do not accuse.
5. **Privacy is visible.** Before any save action, the screen says exactly
   what is saved and what is not ("Message save aagadhu. Signals + score
   mattum."). Guest check saves nothing. Saving a report is always optional
   and opt-in, never pre-ticked.
6. **Calm, not alarming.** Even "Very high caution" uses a steady layout:
   score, why, then *what to do next*. Red is used for caution, never
   flashing, never full-screen. The already-paid rescue section is supportive
   ("Already pay pannitiya?") with concrete steps, no blame language.
7. **Big tap targets, readable in sunlight.** Minimum 46px targets, 16px+
   body text (also prevents iOS input zoom), strong contrast (§5), no
   information carried by colour alone — every risk level also has a text
   label and the score number.
8. **No dead ends.** Every screen ends with a next action: copy a template,
   save a report, check another message, go to dashboard. Errors say what
   happened and what to do, in Tanglish, never a raw server message.
9. **Fast on slow networks.** System fonts only, no webfont download, no
   images required for meaning, CSS/JS stay small. Loading states appear
   immediately so a slow connection never looks like a hang.

---

## 2. User flow

### 2.1 Guest (no account — the main flow, must always work)

```
Open app
  └─ Home / Checker (hero + paste box + tick questions)
       ├─ [Sample buttons] → fills example message (risky / normal)
       ├─ [Clear] → empties message + ticks, hides result
       └─ [Check pannu]
            ├─ empty input → inline error, stay on checker
            ├─ loading → button "Checking…" disabled + spinner
            └─ Result (scrolls into view, aria-live announced)
                 ├─ Score circle + level label + meter
                 ├─ Signals found (each: title, points, why)
                 ├─ Verify panna vendiya steps (checklist)
                 ├─ Disclaimer line
                 └─ Optional: save report
                      ├─ Guest: "Anonymous report save pannu"
                      │    → success toast + report appears in §4 list
                      └─ Logged in: "En account-la save pannu" (goes to
                           My Reports) — anonymous option still offered
  └─ Templates (copy company message / copy placement-cell message)
  └─ Reports + stats (search, risk filter, pagination)
  └─ Already pay pannitiya? (rescue steps)
```

### 2.2 Register / login

```
Nav auth bar: [Login] [Register free]
  Register → name, email, password, confirm password
             → validation errors inline under each field
             → success → auto-login → Dashboard + welcome toast
             → "Already account iruka? Login pannu" link
  Login    → email, password (+ show/hide password toggle)
             → wrong credentials → one generic error (never say which
               field is wrong), fields keep email, password cleared
             → success → Dashboard (or back to checker if they came
               from "save report" — return-to intent preserved)
  Logout   → nav button → confirm not needed → Home + "Logout aayachu" toast
```

### 2.3 Logged-in dashboard

```
Dashboard
  ├─ Greeting + quick stats (my checks, my reports, high-caution count)
  ├─ [Pudhu check pannu] → Home checker
  ├─ Check history (date, score badge, level, category) — paginated
  │    └─ row tap → read-only result detail (signals + checklist)
  │    └─ [Export] → download my history (CSV)
  ├─ My reports (company, category, score badge, status, date)
  │    ├─ [Edit] → edit form (company label, category, summary)
  │    ├─ [Delete] → confirm dialog → deleted toast, row removed
  │    └─ status chip: Published / Pending review / Removed by admin
  └─ Account settings
       ├─ Change name
       ├─ Change password (current + new + confirm)
       └─ Delete account (danger zone, type-to-confirm or password
          confirm, explains what is deleted) 
```

### 2.4 Admin moderation

```
Admin login (role=admin) → Admin panel (nav shows "Admin")
  ├─ Queue tabs: Pending / Published / Removed (counts on tabs)
  ├─ Search + risk filter + pagination (same controls as public list)
  ├─ Each report row: badge+score, company, category, summary,
  │   signals, reporter (account name or "Anonymous"), date, status
  ├─ Actions per row: [Approve] [Remove] [Restore] (context-dependent)
  │    └─ Remove → confirm dialog with optional reason → status Removed,
  │       disappears from public list, stays visible to owner as
  │       "Removed by admin"
  └─ Stats strip: total reports, pending count, last 7 days,
      high-caution count
```

### 2.5 States every data screen must have

`Loading` (skeleton/spinner, §4.12) → `Content` | `Empty` (friendly
Tanglish + next action) | `Error` (message + [Retry] button). No screen may
show a blank area while waiting or after a failure.

---

## 3. Information architecture / navigation

Single-page app, section views switched by JS (hash routes so back button
works): `#/` home checker · `#/login` · `#/register` · `#/dashboard` ·
`#/dashboard/history` · `#/dashboard/reports` · `#/dashboard/settings` ·
`#/admin`. Home keeps the current one-page scroll (checker → result →
templates → reports/stats → rescue) because guests arrive with one message
and should not hunt through menus.

**Top nav / auth bar** (new — does not exist in current build): sticky bar
above the hero on every screen.

```
┌────────────────────────────────────────────────┐
│ OfferCheck by CodeQor      Login  [Register]   │  guest
│ OfferCheck by CodeQor   Dashboard  Name ▾      │  logged in
│ OfferCheck by CodeQor   Admin  Dashboard  Name▾│  admin
└────────────────────────────────────────────────┘
```

- Left: brand (tap → home). Right: auth actions. Name menu (tap) opens a
  simple dropdown: My dashboard / Account settings / Logout.
- Mobile 360px: brand shortens to "OfferCheck"; Login + Register stay as
  two compact buttons (min-height 46px). No hamburger — there are at most
  3 actions, hiding them helps nobody.
- Sticky with a subtle shadow once scrolled; background `--card`, bottom
  border `--border`. Hero gradient stays below it on home only; inner
  screens (login/dashboard/admin) use a plain page header instead of the
  big hero so forms start higher on the phone.

---

## 4. Screens and wireframes

Widths below are the 360px phone layout. Desktop behaviour in §8.
`[ … ]` = button, `( … )` = input, `▾` = select.

### 4.1 Home / Checker (existing — keep, small refinements)

```
┌──────────────────────────────────┐
│ NAV / AUTH BAR (sticky)          │
├──────────────────────────────────┤
│ HERO (gradient brand-dark→brand) │
│  OfferCheck by CodeQor           │
│  Pay panna munnadi, check pannu. │  H1
│  Internship / training offer…    │  sub, max 3 lines mobile
│  Idhu company-a "scam" nu        │
│  solladhu; signals dhaan…        │
├──────────────────────────────────┤
│ CARD 1. Offer message check pannu│
│  Label: Offer message paste…     │
│  ( textarea, 6 rows )            │
│  hint: 0/5000 · save aagadhu     │
│  [Sample: fee+final day]         │
│  [Sample: normal offer] [Clear]  │
│  FIELDSET risk questions (11)    │
│   ☐ Fee ketanga…                 │  each row ≥46px tap area
│   ☐ Personal UPI / QR…           │
│   …                              │
│  FIELDSET nalla signals (3)      │
│   ☐ Official domain email…       │
│  [ Check pannu ]  primary, full  │
│   width on mobile                │
│  error line (role=alert)         │
└──────────────────────────────────┘
```

Refinements vs current: checkbox rows get full-row tap area with padding
(current row is only as tall as the text); sample buttons wrap 2-per-row on
360px; char count turns `--very` only past 4,800 chars (warning, not error).

### 4.2 Result (existing — keep, add save variants)

```
┌──────────────────────────────────┐
│ CARD 2. Result                   │
│   ╭─────╮  Very high caution     │  level label in level colour
│   │ 77  │  Score = risk signals  │
│   │/100 │  oda total. Verdict    │
│   ╰─────╯  illa.                 │
│  ▓▓▓▓▓▓▓▓▓▓░░░░  meter          │  fill = score %, level colour
│  Signals found                   │
│  ┌────────────────────────────┐  │
│  │ Fee before joining    +30  │  │  critical = red-tint card
│  │ why text…                  │  │  positive = green-tint card
│  └────────────────────────────┘  │
│  Verify panna vendiya steps      │
│  1. …  2. …  3. …                │
│  disclaimer (hint)               │
│  ─ ─ dashed divider ─ ─          │
│  Report save pannalama? optional │
│  ( Company name optional )       │
│  ( Type ▾ )  ( Short summary )   │
│  [ Anonymous report save pannu ] │
│  guest hint: account irundha     │
│  history-la save aagum [Login]   │
│  status line (role=status)       │
└──────────────────────────────────┘
```

- Logged-in variant: primary button becomes `[ En account-la save pannu ]`,
  secondary ghost `[ Anonymous-a save pannu ]`.
- After save: button disables, success toast (§7.9), status line shows
  report id short form + score + level (as current build does).
- "Check innonu" ghost button under save box → clears and scrolls to top
  of checker. (New; prevents the dead-end after saving.)

### 4.3 Templates (existing — keep)

Two read-only textareas (company message, placement-cell/HOD message), each
with its own `[ Copy message ]` ghost button directly under it. Copy success
→ toast "Copied. Paste panni anupu."; clipboard failure → text auto-selected
+ hint (current behaviour, keep). Textareas: `--bg` fill to signal
read-only, still focusable/selectable.

### 4.4 Reports + stats (existing — add pagination + export for logged-in)

```
┌──────────────────────────────────┐
│ CARD 4. Students report panna    │
│         patterns                 │
│  ┌──────┐┌──────┐┌──────┐┌─────┐ │
│  │ 128  ││  14  ││  41  ││  63 │ │  stat cards, 2×2 on 360px
│  │total ││7 days││high  ││top  │ │
│  └──────┘└──────┘└──────┘└─────┘ │
│  ( Search company / summary )    │
│  ( All risk levels ▾ ) [Search]  │
│  hint: N report(s) found.        │
│        Ellame user-reported,     │
│        unverified.               │
│  ┌────────────────────────────┐  │
│  │ [High caution · 68/100]    │  │  badge + score
│  │ ABC Training · internship  │  │
│  │ date · user-reported…      │  │
│  │ summary text               │  │
│  │ Signals: fee, urgency…     │  │
│  └────────────────────────────┘  │
│  … 10 per page …                 │
│  [‹ Prev]  Page 2 / 5  [Next ›]  │  pagination (new)
└──────────────────────────────────┘
```

- Page size 10. Prev/Next disabled at ends; page indicator is text, not
  only buttons. Changing search/filter resets to page 1.
- Empty state (§4.12) replaces list; stats still show.

### 4.5 Already-paid rescue (existing — keep)

Danger-tint card (`--danger-bg`, border `--danger-border`), numbered steps,
1930 and cybercrime.gov.in bold. Phone number `1930` is a `tel:` link with
≥46px tap area. Supportive heading, no blame. AICTE free-portal note stays
as hint text at the bottom.

### 4.6 Login (new)

```
┌──────────────────────────────────┐
│ NAV                              │
│ CARD (max-width 440px, centred)  │
│  Login pannu                     │  H1-size page title
│  Account irundha check history   │
│  + reports save panna mudiyum.   │
│  Guest-a check panna login       │
│  thevai illa.                    │  reassurance line (principle 1)
│  Label Email                     │
│  ( you@example.com )             │
│  Label Password        [Show]    │
│  ( •••••••• )                    │
│  error box (role=alert, hidden   │
│  until error)                    │
│  [ Login pannu ] primary full    │
│  Account illa-ya? Register pannu │  link
│  [← Guest-a check pannu] ghost   │
└──────────────────────────────────┘
```

### 4.7 Register (new)

Same card shell as login. Fields: Name ("Un peru"), Email, Password
(hint: "Kammiya 8 characters"), Confirm password. Inline error under the
field that failed; error summary box at top only for server errors.
Privacy line above the button: "Email login-ku mattum. Vera yarukum
kaatadhu." Primary `[ Account create pannu ]`. Link to login below.

### 4.8 Dashboard (new)

```
┌──────────────────────────────────┐
│ NAV (Dashboard · Name ▾)         │
│ Vanakkam, {name}                 │  plain text heading, no emoji
│ ┌──────┐┌──────┐┌──────┐         │
│ │  12  ││   3  ││   2  │ stats   │
│ │checks││reports││high  │         │
│ └──────┘└──────┘└──────┘         │
│ [ Pudhu check pannu ] primary    │
│ TABS: [History][My reports]      │  segmented control, 46px
│       [Settings]                 │
│ ── History tab ──                │
│  [Export CSV] ghost, right       │
│  rows: [badge score] category    │
│        date · signals count      │
│  pagination                      │
│ ── My reports tab ──             │
│  rows: badge, company, status    │
│        chip, [Edit] [Delete]     │
│  pagination                      │
│ ── Settings tab ──               │
│  ( Name ) [Save]                 │
│  Change password fields [Save]   │
│  DANGER ZONE card                │
│  [ Delete account ] danger       │
└──────────────────────────────────┘
```

- History row tap → result detail view (same layout as §4.2 minus save
  box, plus `[← Back]`). Read-only.
- Edit report: inline expanding form in the row (mobile) / modal (desktop
  ≥640px) with company label, category select, summary; `[Save changes]`
  primary, `[Cancel]` ghost. Score/signals are NOT editable (server-owned)
  — show them read-only with hint "Score maaradhu — signals base panni
  server calculate pannum."
- Delete report / delete account: confirm dialog (§7.10). Delete account
  additionally requires typing password; copy explains history + reports
  are deleted, anonymous public reports already saved stay anonymous.
- Status chips: Published = `--ok` tint; Pending review = `--warn` tint;
  Removed by admin = `--very` tint. Always with text, never colour-only.

### 4.9 Admin moderation (new)

```
┌──────────────────────────────────┐
│ NAV (Admin · Dashboard · Name ▾) │
│ Admin — Report moderation        │
│ stat strip: total · pending ·    │
│             7 days · high        │
│ TABS [Pending (4)] [Published]   │
│      [Removed]                   │
│ ( Search ) ( Risk ▾ ) [Search]   │
│ rows: badge+score, company,      │
│  category, summary, signals,     │
│  reporter / Anonymous, date      │
│  [Approve] [Remove]              │  pending tab
│  [Remove]                        │  published tab
│  [Restore]                       │  removed tab
│ pagination                       │
└──────────────────────────────────┘
```

Approve = primary small; Remove = danger-outline small; Restore = ghost
small. After action: row leaves the tab list, toast confirms, tab counts
update. Empty queue: "Pending reports illa. Ellame clear." success-style
empty state.

### 4.10 Export

`[Export CSV]` on dashboard history and my-reports. Tap → file downloads
(`offercheck-history.csv`), toast "Export ready. Download aayachu." If
history is empty the button is disabled with hint. Export never includes
raw message text (it was never saved).

### 4.11 Footer (existing — update copy)

"OfferCheck by CodeQor. Idhu risk signals checker dhaan — legal advice
illa, company verdict illa." Remove "local prototype" wording in the
complete version; publish status is an owner decision, not UI copy.

### 4.12 Loading / empty / error / success states

- **Loading (lists/stats):** 3 skeleton rows (grey bars, `--skeleton`
  fill, gentle pulse; static under reduced-motion) + `aria-busy="true"`
  on the container. Buttons doing async work: disabled + label changes
  ("Checking…", "Saving…", "Login pandren…") + CSS spinner.
- **Empty:** centred hint text + one next-action button. Examples:
  reports "Innum reports illa. First check panni, venum-na report save
  pannu." `[Check pannu]`; history "Innum checks illa." `[Pudhu check]`;
  search-no-match "Indha search-ku reports illa. Vera word try pannu."
  `[Clear search]`.
- **Error:** error box (danger tint, `--very` text, role=alert) with
  Tanglish message + `[Retry]` ghost button where retry makes sense
  (list/stats load). Form errors inline under fields (§7.3).
- **Success:** toast (§7.9) + inline status line where the action happened.
  Never navigate away silently after save/edit/delete.

---

## 5. Colour system

All tokens are CSS variables in `:root` in `styles.css`. Existing token
names are kept; new tokens are marked **new**, changed values **changed**
(see §10). Contrast ratios computed against the stated background;
WCAG AA requires ≥4.5:1 for normal text, ≥3:1 for large text (≥24px, or
≥18.66px bold) and for essential UI boundaries/graphics.

### 5.1 Core palette

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--bg` | `#f4f6fb` | page background | text on it 14.89:1 |
| `--card` | `#ffffff` | card / nav / input background | — |
| `--text` | `#17203a` | body + heading text | 16.10:1 on `--card`, 14.89:1 on `--bg` |
| `--muted` | `#5b657d` | hint / secondary text | 5.83:1 on `--card`, 5.39:1 on `--bg` |
| `--brand` | `#2456d6` | primary buttons, links, focus ring | white on it 6.22:1; it on white 6.22:1 |
| `--brand-dark` | `#173a91` | hero gradient start, ghost-button text | white on it 10.24:1 |
| `--brand-hover` **new** | `#1d47b4` | primary button hover/active | white on it 8.04:1 |
| `--brand-tint` **new** | `#eef2fd` | stat cards, selected tab, info tint | `--text` on it 14.38:1; `--muted` 5.21:1 |
| `--border` | `#dbe1ee` | card borders, dividers (decorative) | 1.31:1 — decorative only, never the sole boundary of an input |
| `--border-strong` **new** | `#7c8699` | input/select/textarea borders, checkbox border | 3.67:1 on white (passes 3:1 non-text) |
| `--skeleton` **new** | `#e8ecf5` | loading skeleton fill, meter track | decorative |
| `--overlay` **new** | `rgba(23,32,58,.55)` | modal/dialog backdrop | — |

### 5.2 Risk-level colours

Level colour is always paired with the level text label and score number
(never colour-only). Badge = white text on level colour; level label in
result = level colour text on white; meter fill + score-circle ring =
level colour.

| Level | Token | Hex | White-on / on-white | Tint bg token | Text on tint |
|---|---|---|---|---|---|
| Fewer signals | `--ok` | `#177245` | 5.95:1 ✓ AA | `--ok-bg` **new** `#e7f6ee` | `--text` 14.43:1; `--ok` 5.33:1 |
| Verify carefully | `--warn` **changed** | `#8a5a12` | 5.91:1 ✓ AA | `--warn-bg` **new** `#fdf3e0` | `--text` 14.63:1; `--warn` 5.37:1 |
| High caution | `--high` | `#c2410c` | 5.18:1 ✓ AA | `--high-bg` **new** `#fdeee4` | `--text` 14.21:1; `--high` 4.57:1 |
| Very high caution | `--very` | `#b91c1c` | 6.47:1 ✓ AA | `--danger-bg` **new** `#fdecec` | `--text` 14.10:1; `--very` 5.66:1 |

- **Why `--warn` changed:** current `#b7791f` is 3.64:1 — fails AA for the
  badge text and the result level label. `#8a5a12` keeps the same amber
  family at 5.91:1. `app.js` `LEVEL_COLORS.verify` must change to match.
- Signal cards: positive → `--ok-bg` bg + `#bfe3cf` border (keep current);
  critical → `--danger-bg` bg + `--danger-border` **new** `#f3c2c2`
  (formalises the hard-coded values already in the CSS). Rescue card uses
  the same danger pair. Body text inside tinted cards is always `--text`
  or `--muted` (both pass on every tint above); level colour inside a tint
  is used only for bold labels ≥ the ratios shown.
- Error text: `--very` on white 6.47:1 ✓. Success text: `--ok` on white
  5.95:1 ✓. Link colour `--brand` on white 6.22:1 ✓, always underlined
  in body text (not colour-only).

### 5.3 Rules

- No new hex values in components — tokens only. `app.js` level colours
  must mirror `--ok/--warn/--high/--very` exactly (better: read via
  `getComputedStyle` or set a `data-level` attribute and let CSS colour
  it — Frontend's choice, but one source of truth).
- Dark mode: out of scope for this version (students, daylight use,
  keep scope). Tokens are named semantically so it can be added later.

---

## 6. Typography, spacing, radius, shadow

### 6.1 Typography

System stack (keep current — zero download, renders Tamil/Tanglish fine):
`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
Base `16px`, line-height `1.5`. Scale (tokens optional; values fixed):

| Role | Size | Weight | Line-height |
|---|---|---|---|
| Hero H1 | 1.9rem (30px) → 2.4rem ≥640px | 800 | 1.15 |
| Page title (login/dashboard/admin) | 1.6rem (26px) | 800 | 1.2 |
| Card H2 | 1.25rem (20px) | 700 | 1.3 |
| H3 | 1.05rem (17px) | 700 | 1.35 |
| Body / inputs / buttons | 1rem (16px) | 400 / 600–700 buttons | 1.5 |
| Hint / secondary | 0.92rem (15px) | 400 | 1.45 |
| Badge / chip | 0.82rem (13px) | 700 | 1.3 |
| Score number | 1.9rem | 800 | 1 |
| Stat number | 1.5rem | 800 | 1.1 |

Minimum text size anywhere: 13px (badges only). Inputs stay 16px so iOS
does not auto-zoom. Numbers in score/stats: `font-variant-numeric:
tabular-nums` so counts don't jitter.

### 6.2 Spacing scale

4px base: `--space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px;
--space-5:20px; --space-6:24px; --space-8:32px` **(new tokens)**.
Page padding 14px sides mobile / 24px ≥640px. Card padding 18px mobile /
24px ≥640px. Card gap 16px. Field label→input 6px; field→next field 16px.
Section heading→content 12px.

### 6.3 Radius and shadow

`--radius-sm:10px` (inputs), `--radius-md:12px` (signal/report rows,
fieldsets, stat cards), `--radius-lg:14px` (cards), `--radius-pill:999px`
(buttons, badges, meter). Existing values kept, now tokenised.
Shadows **(new)** — current build is flat; add only where layering means
something: `--shadow-nav: 0 1px 8px rgba(23,32,58,.08)` (sticky nav when
scrolled), `--shadow-modal: 0 12px 40px rgba(23,32,58,.25)` (dialogs,
dropdown), `--shadow-toast: 0 6px 24px rgba(23,32,58,.18)`. Cards stay
flat with border (cheap to render, clear in sunlight).

---

## 7. Component specifications

### 7.1 Buttons — min-height 46px, pill radius, 16px, weight 700

| Variant | Style | Use |
|---|---|---|
| `.btn.primary` | bg `--brand`, white text; hover `--brand-hover`; active translateY(1px) | one per screen: Check pannu, Login, Register, Save |
| `.btn` (default/secondary) | white bg, 1px `--brand` border, `--brand-dark` text | Save report (guest), Search |
| `.btn.ghost` | white bg, 1px `--border-strong` border, `--text`, weight 600 | samples, Clear, Copy, Cancel, Prev/Next, Export |
| `.btn.danger` **new** | bg `--very`, white text (6.47:1) | Delete account (inside confirm), final destructive confirm |
| `.btn.danger-outline` **new** | white bg, 1px `--very` border, `--very` text | Delete report, admin Remove |
| `.btn.small` **new** | min-height 46px still on touch; padding 8px 14px; 15px | row actions (Edit/Delete/Approve) — height never below 46px on mobile |

States: `:focus-visible` 3px `--brand` outline, offset 2px (§9);
`:disabled` opacity .55 + `cursor:not-allowed` + `aria-disabled` handling
by native `disabled`; loading = disabled + spinner + "…ing" label.
Primary is full-width on mobile in forms/checker; auto width ≥640px
(current behaviour, keep). Button rows wrap with 8px gap; never two
primaries side by side.

### 7.2 Inputs, textarea, select

Full width; padding 11px 12px; 1px `--border-strong` border (**changed**
from `--border` — see §10); radius `--radius-sm`; 16px text; bg `--card`.
Focus: 2px `--brand` outline offset 1px (keep) — plus border stays, so
focus is visible even if outline is clipped. Error state: border
`--very`, `aria-invalid="true"`, error text below in `--very` 15px.
Read-only template textareas: bg `--bg`. Password field: Show/Hide toggle
button inside right edge, 46px tap area, `aria-pressed`, label "Show
password"/"Hide password". Selects keep native control (best on phones).

### 7.3 Labels and form errors

Every input has a visible `<label>` (no placeholder-only labels — current
build already does this; search input keeps `aria-label` + add visible
label on dashboard/admin where space allows). Hints under label or input
in `--muted`. Inline error: directly under field, `--very`, 15px,
`role="alert"` on submit summary or `aria-describedby` linking field →
error. On submit with errors: focus moves to first invalid field.

### 7.4 Checkboxes (tick questions)

Native checkbox 20×20px (keep), accent-color `--brand` **(new)** so the
tick matches brand. Whole label row is the tap target: padding 10px 8px,
min-height 46px, radius `--radius-sm`; checked row gets `--brand-tint`
background **(new)** so state is visible at a glance. Fieldsets keep
border + bold legend (risk questions / nalla signals).

### 7.5 Cards

`--card` bg, 1px `--border`, radius `--radius-lg`, padding §6.2, gap
16px. Variants: `.card.danger` (rescue, danger zone), auth card
(max-width 440px centred), dashboard/admin section cards. Headings inside
cards start at H2 (page H1 is hero or page title — one H1 per screen).

### 7.6 Score circle + meter

Circle 96×96px, 8px ring in level colour, score number + "/100" muted
small. Meter: 12px track `--skeleton`, fill level colour, width = score%,
`transition: width .4s ease` (disabled under reduced motion). Meter has
`role="meter"` (or progressbar) with `aria-valuenow/min/max` and
`aria-label="Risk signal score"` **(new — currently visual only)**.
Level label beside circle, 1.2rem weight 800, level colour.

### 7.7 Badges and status chips

Pill, white 13px bold text on level colour (§5.2), text = "Level ·
score/100". Status chips (dashboard/admin): tint bg + dark text of same
family (Published `--ok-bg`/`--ok`, Pending `--warn-bg`/`--warn`,
Removed `--danger-bg`/`--very`) — ratios in §5.2 all pass AA.

### 7.8 Stat cards, nav/auth bar, tabs, pagination

- Stat card: `--brand-tint` bg, radius `--radius-md`, centred number +
  muted label; grid 2 columns at 360px, 4 across ≥640px.
- Nav/auth bar: §3. Height ≥56px; brand 17px weight 700; auth buttons
  `.btn.small` variants; dropdown menu card with `--shadow-modal`,
  items ≥46px tall.
- Tabs (dashboard/admin): segmented control — container `--skeleton` bg
  pill; active tab `--card` bg + `--text` bold + subtle shadow; inactive
  `--muted`; each tab min-height 46px, `role="tablist/tab"`,
  `aria-selected`. Counts in tab label: "Pending (4)".
- Pagination: `[‹ Prev]` ghost, "Page X / Y" text (tabular nums),
  `[Next ›]` ghost; disabled at ends; container `aria-label="Pagination"`.
  On 360px it fits one row; never shrink buttons below 46px height.

### 7.9 Toasts / status messages

Fixed bottom-centre (mobile: full-width minus 16px margins; desktop:
max-width 420px), `--text` bg, white text, radius `--radius-md`,
`--shadow-toast`, padding 12px 16px, auto-dismiss 4s, `role="status"`.
Success toast may include a leading ✓ character (text, not emoji icon).
Error toasts: `--very` bg. Toasts never block the primary button —
position above bottom safe-area; if a form's primary is at screen bottom,
toast overlays briefly and dismisses (acceptable) but must not steal focus.

### 7.10 Confirm dialog

Native `<dialog>` preferred. Backdrop `--overlay`; card radius
`--radius-lg`, `--shadow-modal`, max-width 420px, margin 16px mobile.
Title = question in Tanglish ("Indha report delete pannalama?"), body =
consequence in one line, actions: `[Cancel]` ghost + `[Delete]`
`.btn.danger`. Focus trapped, Esc cancels, focus returns to the button
that opened it. Delete-account variant adds password field.

### 7.11 Report / history rows

Bordered row cards (current `.reports li` style): badge first line with
company/category bold beside it, meta line muted (date · note), summary,
signals muted. Dashboard/admin rows add action buttons right-aligned
below content on mobile (never squeezed beside text at 360px), inline
right ≥640px.

---

## 8. Responsive behaviour (mobile-first)

Base styles = 360px phone. Breakpoints (min-width, mobile-first):

| Breakpoint | Layout changes |
|---|---|
| **360px base** | Single column; main max-width none, padding 14px; primary buttons full-width; stat grid 2 cols; search stacked (input, select, button); score row: circle + label side by side (fits 360px); row actions below content; nav compact (§3) |
| **≥480px** | Sample buttons 3 in a row; stat grid stays 2 (4 would squeeze labels); auth card centred with margin |
| **≥640px** (existing breakpoint, keep) | Hero padding 40px, H1 2.4rem; primary buttons auto-width; search row 2fr/1fr/auto; stat grid 4 cols; card padding 24px; edit-report becomes modal; row actions inline right |
| **≥900px** | Main max-width 820px centred (current); dashboard/admin max-width 960px; dashboard history/reports could use 2-col row grid — optional, single column is acceptable and safer |
| **≥1280px** | No further widening. Line length stays readable; extra space is margin. |

Rules at every width: no horizontal scroll; tap targets ≥46px; text never
below 13px; images none required. Test widths: **360, 390, 768, 1280**.

---

## 9. Accessibility checklist (build requirements)

- [ ] Contrast: all text/background pairs per §5 (AA ≥4.5:1 normal,
      ≥3:1 large/non-text). `--warn` updated value used everywhere,
      including `app.js`.
- [ ] Focus visible: every interactive element has `:focus-visible`
      3px `--brand` outline, 2px offset. Never `outline:none` without a
      replacement. Focus order = visual order; skip-link "Checker-ku
      po" as first element on home **(new)**.
- [ ] Labels: every input/select/textarea has a visible label or
      `aria-label`; errors linked via `aria-describedby`,
      `aria-invalid` on invalid fields.
- [ ] Live regions: result card `aria-live="polite"` (keep); save/copy
      status `role="status"` (keep); form/server errors `role="alert"`;
      toasts `role="status"` (errors `role="alert"`); list containers
      `aria-busy` while loading.
- [ ] Score meter exposed as meter/progressbar with value (§7.6);
      level never conveyed by colour alone (label + number always).
- [ ] Tap targets ≥46×46px: buttons, checkbox rows, tabs, pagination,
      dropdown items, tel: link, show-password toggle.
- [ ] Reduced motion: `@media (prefers-reduced-motion: reduce)` —
      meter transition off, skeleton pulse off, smooth scroll off
      (`scrollIntoView` behaviour auto), button press transform off.
- [ ] Keyboard: full flow operable by keyboard; dialog focus trap +
      Esc; dropdown closes on Esc and returns focus; tabs arrow-key
      support or plain buttons (buttons acceptable if labelled).
- [ ] Zoom/text scaling: layout survives 200% zoom at 360px (no clipped
      buttons, no horizontal scroll); inputs 16px (no iOS auto-zoom).
- [ ] Language: English / தமிழ் only (§13); `<html lang>` follows the
      selected language (`en` / `ta`).
- [ ] Headings: one H1 per screen, H2 card titles, no skipped levels.

---

## 10. Changes from current CSS (Frontend must apply)

Kept as-is: palette core, hero gradient, card style, pill buttons, 46px
min-height, 640px breakpoint, fieldset/checkbox pattern, badge classes,
stat grid, meter, score circle, focus outline on inputs.

| # | Change | Why |
|---|---|---|
| 1 | `--warn: #b7791f → #8a5a12` (CSS + `app.js` LEVEL_COLORS) | 3.64:1 fails AA; new value 5.91:1 (§5.2) |
| 2 | Input/select/textarea border `--border → --border-strong #7c8699` | `#dbe1ee` is 1.31:1 — input boundary nearly invisible in sunlight; needs ≥3:1 |
| 3 | Tokenise hard-coded hexes: `#eef2fd→--brand-tint`, `#e8ecf5→--skeleton`, `#fff7f7→--danger-bg #fdecec`, `#f3c2c2→--danger-border`, `#f3fbf6→--ok-bg #e7f6ee` | One source of truth; tints rechecked for AA |
| 4 | Add tokens: `--brand-hover`, `--warn-bg`, `--high-bg`, `--overlay`, spacing/radius/shadow tokens (§5–6) | New screens/components need them; no hard-coded values |
| 5 | Add `.btn.danger`, `.btn.danger-outline`, `.btn.small`, hover states | Delete/admin actions; current CSS has no danger or hover style |
| 6 | `:focus-visible` outline on buttons/links/tabs (currently only inputs have focus style) | Keyboard users currently get no visible focus on buttons |
| 7 | Checkbox rows: padding + min-height 46px + checked-row tint + `accent-color` | Current tap area is text-height only |
| 8 | Meter `role`/aria values; result level colour via token/`data-level` | Screen-reader access; single colour source |
| 9 | New components: nav/auth bar, tabs, pagination, toasts, dialog, skeleton, status chips, auth/dashboard/admin layouts | Complete-version screens (§4.6–4.10) |
| 10 | `prefers-reduced-motion` block; skip-link; tabular-nums on score/stats | §9 |
| 11 | Footer copy: remove "local prototype" wording | Complete version; publish decision is owner's, not UI copy |

No mismatch found in layout structure — current HTML sections map 1:1 to
§4.1–4.5 and should be extended, not rewritten.

---

## 11. Verification checklist for Testing Team

Check at **360px and 1280px** (plus 390/768 spot-checks), keyboard-only
pass, and with reduced-motion enabled. Mark pass/fail per line.

**Global**
- [ ] No horizontal scroll at any test width; no text below 13px.
- [ ] Every button/tab/checkbox-row/pagination control ≥46px tall.
- [ ] Focus outline visible on every interactive element (Tab through).
- [ ] Nav shows correct state: guest / logged-in / admin; brand → home.
- [ ] Toasts appear, auto-dismiss, don't steal focus.

**Guest flow**
- [ ] Checker works with no account; sample buttons fill; Clear resets.
- [ ] Empty check → inline error, no crash, focus sensible.
- [ ] Result: score, level label + colour match §5.2 (verify colour
      #8a5a12), meter width = score, signals + checklist + disclaimer.
- [ ] Copy buttons copy; failure path selects text + hint.
- [ ] Anonymous save → success toast + status line; report appears in
      list; stats update.
- [ ] Reports: search, risk filter, pagination (prev/next/page count,
      disabled ends, filter resets to page 1), empty + error states.
- [ ] Rescue card: 1930 is a tel: link, steps readable.

**Auth**
- [ ] Register validation inline per field; duplicate email error is
      generic + clear; success → dashboard + toast.
- [ ] Login wrong password → generic error, email kept, password cleared.
- [ ] Show/hide password works with aria-pressed; logout → home + toast.
- [ ] Logged-in save from result goes to My Reports; anonymous still works.

**Dashboard**
- [ ] Stats correct; history rows open read-only detail; export downloads
      CSV; empty history disables export + shows empty state.
- [ ] Edit report saves company/category/summary only; score unchanged.
- [ ] Delete report asks confirm; cancel keeps, confirm removes + toast.
- [ ] Change name/password work; wrong current password errors inline.
- [ ] Delete account requires password confirm; afterwards login fails
      and public anonymous reports remain.

**Admin**
- [ ] Non-admin cannot see/open admin view.
- [ ] Tabs show counts; approve/remove/restore move rows correctly and
      update counts; removed report disappears from public list but owner
      sees "Removed by admin".
- [ ] Search/filter/pagination work in admin; empty queue state shows.

**States & accessibility**
- [ ] Loading skeletons/spinners on every async list/action; buttons
      disabled with "…ing" label while pending (double-tap safe).
- [ ] Error state with Retry on list/stats failure (simulate offline).
- [ ] Screen reader: result announced, errors announced, meter value read.
- [ ] Reduced motion: no meter animation, no smooth scroll, no pulse.
- [ ] 200% zoom at 360px: usable, no clipped controls.
- [ ] Contrast spot-check: badge text, hint text, level labels vs §5.

---

*Design only — no HTML/CSS/JS was edited by the UI/UX Team. Frontend Team
implements; Testing Team verifies against §11. No publish/deploy without
Sreejith's approval.*

---

## 12. Real-world upgrade design (23 Dec 2026, evening)

Owner instruction: *"Ippa ready panna rendu application vanthu real world
use pannura maari maathu"* — make the ready app usable by real people.
UI/UX Designer Team designed this section first; Frontend/Backend/Database
build to it; Testing verifies §12.9. No push/deploy without owner approval.

### 12.1 First open — value in 5 seconds
- Hero keeps the one-line promise, adds three numbered steps
  (1 Paste pannu → 2 Signals paaru → 3 Verify panni decide pannu) and one
  big "Offer check pannu" button that jumps to the checker. No marketing
  wall, no login wall: guest check stays the main flow.
- Trust line stays visible in the hero: the app never labels a company a
  "scam"; it checks risk signals in the message.
- Wake-up honesty: free hosting sleeps. If any API call takes >2.5s, a
  banner appears — "Server ezhundhukudhu… first open konjam time aagum.
  Page close pannadha." — and disappears when the call finishes. Loading
  button labels ("Checking…") stay. Errors keep a Retry path (reports /
  stats get a visible Retry button; check errors say try again).
- Offline honesty: `offline` event / failed fetch shows "Internet illa
  pola. Check panna server venum — connection vandha apram try pannu."
  The offline shell (§12.4) never pretends checking works offline.

### 12.2 Trust pages
- Real routes, same design tokens, mobile-first: `/privacy`, `/terms`,
  `/about`. Footer links on every page.
  - Privacy: exactly what is stored (account name/email + password hash,
    saved checks, moderated reports without raw message, feedback with
    emails/phones redacted), what is never stored (raw message in
    reports, OTP, bank/Aadhaar/PAN, IP in reports), export + delete
    account, cookies (session only, no ads/tracking).
  - Terms/disclaimer: risk signals only, never a company verdict, not
    legal advice, verify with college/official sources, user-reported
    reports are unverified and moderated, fair to honestly-labelled paid
    courses.
  - About/CodeQor: who made it, why, fairness rule, feedback route.
    No invented contact email — feedback form is the contact route until
    the owner publishes an address (owner decision).
- Data export + delete account already exist; Testing re-verifies them.

### 12.3 Shareability
- Result summary is shareable text (score, level, top signals, "verify
  before paying", app link): WhatsApp share button, Copy summary button,
  native Share where the browser supports it. Summary never contains the
  pasted message or personal details.
- `<title>`, meta description, Open Graph + Twitter card, canonical,
  theme-color, SVG favicon + PNG app icons, `robots.txt` (API disallowed)
  and `sitemap.xml` for `/`, `/privacy`, `/terms`, `/about`.

### 12.4 PWA / installable
- `manifest.webmanifest` (standalone, theme colour, 192/512 PNG + SVG
  icons) and a service worker caching only the shell (pages, CSS, JS,
  icons). API responses are never cached. Navigation is network-first
  with cached-shell fallback; static assets cache-first with refresh.
- Install button appears only when the browser offers install
  (`beforeinstallprompt`); no fake install button otherwise.
- Offline: shell opens, banner says checking needs the server.

### 12.5 Security (Backend)
- Headers: CSP (self only; worker/manifest/connect self; frame-ancestors
  none; base-uri/form-action self), nosniff, frame deny, referrer policy,
  permissions policy, COOP; HSTS in production/HTTPS mode.
- Rate limits become per-IP (one user cannot block everyone): auth,
  check, report and feedback buckets, friendly 429 Tanglish message.
- Input size limits stay (32 KB body, 5000-char message) and extend to
  feedback (1000 chars, kind allow-list, score 0–100). No secrets in
  code. Admin moderation unchanged, plus feedback review/delete.

### 12.6 Accessibility
- 48px minimum tap targets, body text ≥17px, line-height 1.55, visible
  `:focus-visible` on links/buttons/inputs, skip link kept, labels on
  every input, result heading receives focus and is aria-live announced,
  meter keeps aria values, colour never carries meaning alone (score +
  level text always shown), reduced-motion honoured (no smooth scroll /
  meter animation), works at 200% zoom / large text (fluid layout,
  wrapping buttons, no fixed-height text boxes).

### 12.7 App value
- Three samples: fee+final-day, normal offer, OTP/APK critical.
- "Score eppadi varudhu?" expandable explanation: signals add/subtract
  points, critical signals force High caution, score is not a verdict.
- Next actions: top verify steps first, then full checklist; official
  verification links (official domains only: cybercrime.gov.in, AICTE
  Internship Portal, MCA, PIB, Sanchar Saathi) with "type the address
  yourself" caution for company links.
- "Result wrong-a?" feedback on the result + general feedback form
  (kind: result wrong / suggestion / problem / other). Stored redacted,
  no raw message, admin can read/delete. Additive DB table `feedback`
  (schema v3) — existing Neon data untouched.

### 12.8 Copy rules
Calm, no "scam" verdict on any company, fair to honest paid courses,
privacy stated before every save. Language rules are superseded by §13.

### 12.9 Verification checklist (Testing)
- [ ] `/`, `/privacy`, `/terms`, `/about`, manifest, service worker,
      robots, sitemap, icons all serve with correct types + headers.
- [ ] Feedback: guest submit → admin list → delete; invalid kind/oversize
      rejected; emails/phones redacted; rate limit returns 429.
- [ ] Existing suites stay green (SQLite + Postgres pg-mem); export and
      delete account still pass; admin moderation still passes.
- [ ] Production boot locally (`NODE_ENV=production`, PORT) + curl
      health/home/pages; no secrets/db/node_modules tracked or zipped.
- [ ] Phone visual check remains owner's — never claimed by the team.

---

## 13. Language design — English and Tamil only (23 Dec 2026, night)

Owner instruction: full English and Tamil only, no Tanglish, no other
language. Change ONLY language; no feature or design changes beyond this
section. This section supersedes every Tanglish copy example in §1–§12
(those wireframes stay as historical layout reference only).

### 13.1 Switcher
- Exactly two options, labelled in their own language: **English | தமிழ்**.
  No Tanglish option, no third language, no flags.
- Placement: top of the hero on every page (home, Privacy, Terms, About),
  beside/above the account actions, reachable without scrolling. Same pill
  buttons as the nav (48px tap targets); the selected language is shown
  filled + `aria-pressed="true"`, never by colour alone.
- Switching is instant, in place: no reload, no lost form input, no lost
  result. Dynamic lists and any shown result re-render in the new language;
  transient status messages clear instead of staying in the old language.

### 13.2 Default and memory
- First visit: Tamil if the browser language starts with `ta`, otherwise
  English. English is the static default in the HTML/meta (first paint,
  no-JS, search/share previews).
- The user's choice is remembered on the device (`localStorage`,
  `offercheck-lang` = `en` or `ta` only) and wins over the browser
  language on later visits, on every page including trust pages.
- `<html lang>`, page title and meta description follow the selection.

### 13.3 Coverage — every user-visible string
- All screens, buttons, forms, placeholders, aria labels, errors,
  empty/loading/offline/wake-up states, Privacy/Terms/About, feedback,
  admin labels, share text, verification templates, samples and
  meta/title (where the browser allows) exist in both languages from one
  shared dictionary (`public/i18n.js`), also used by the server.
- Server-generated check text (signal titles/reasons, verification
  checklist, score explanation, level labels, disclaimer) and server
  error/success messages respect the selected language (client sends it;
  API also accepts `lang` in body/query or `Accept-Language`).
- Saved history/reports re-render labels in the selected language from
  their stored signal ids, so old data is not stuck in one language.
  User-written content (company name, summary, feedback) is shown as
  written — it is the user's words, not app language.
- Fairness rule in both languages: the app never labels any company a
  scam; it reports risk signals in the message and verification steps.
- Proper nouns stay as-is in both languages (OfferCheck, CodeQor, UPI,
  WhatsApp, AICTE, MCA, PIB, cybercrime.gov.in, 1930). Numbers keep
  Western digits. Dates use `en-IN` / `ta-IN` locale formatting.
- Detecting signals inside a pasted message is input handling, not app
  language: English and Tamil-script offer messages are detected;
  the app itself never replies in Tanglish.

### 13.4 Verification
- Automated language audit test: EN/TA dictionary key completeness,
  switcher has exactly English + தமிழ், and no Tanglish markers in
  `public/` or server messages.
- Guest check, samples, share summary and feedback verified in both
  languages; full test suite green; production smoke in both languages.

---

## 14. Developer-grade redesign (23 Dec 2026, night)

Owner feedback: the app looked AI-made. This section supersedes the visual
system in §5–§7 and §12 wherever they conflict (layout, flows, copy rules,
language rules in §13 and all features are unchanged). Goal: look like a
real security/fintech verification tool built by a product designer —
plain, trustworthy, data-focused.

### 14.1 Reference analysis — how comparable real tools look

Patterns observed in established verification / safety / fintech tools
(VirusTotal, Have I Been Pwned, Google Safe Browsing transparency pages,
MCA / AICTE / cybercrime.gov.in government service pages, Stripe and
Razorpay dashboards, bank net-banking verification screens):

- **White or near-white flat surfaces.** The page is a document/tool, not a
  poster. No gradient hero, no glow, no decorative background shapes.
- **One restrained primary colour** used sparingly: primary button, links,
  active tab/segment, focus ring. Everything else is neutral grey text,
  grey borders, white cards.
- **1px borders instead of shadows.** Separation comes from hairline
  dividers and table/list rows, not floating shadowed cards.
- **Data presented as rows and tables**: label left, value right,
  tabular numbers, small status chips with tinted background + coloured
  text + 1px border (not white text on saturated pills).
- **Semantic colour only for meaning**: green = ok/fewer signals,
  amber = verify, orange/red = caution. Colour is never decoration and
  never the only carrier of meaning (text label always present).
- **Normal controls**: rectangular buttons with small radius (4–8px),
  standard input boxes, segmented control for a two-way switch
  (English | தமிழ்), plain checkboxes.
- **One type scale, system font**, left-aligned, modest heading sizes.
  No oversized marketing headline; the tool itself is the first screen.
- **Icons, when present, are simple line icons** in one stroke weight,
  or a small flat logo mark. No emoji as icons.

### 14.2 Design system

**Primary colour (one, purpose-chosen): deep teal-green `#0e5a4d`.**
Why: OfferCheck is a *verification* tool — "checked before you pay".
Deep teal-green reads as verified/safe and institutional (banking,
government service) without the generic AI blue/purple gradient look, and
it stays distinct from the brighter semantic success green used only in
results. White text on it is 8.11:1 (AA/AAA for normal text).

Tokens (CSS `:root` in `public/styles.css`; tokens only, no one-off hexes):

| Token | Light | Dark (`prefers-color-scheme`) | Use |
|---|---|---|---|
| `--primary` | `#0e5a4d` | `#5ec8b4` | primary button, links, active segment, focus |
| `--primary-hover` | `#0a463c` | `#7ad6c4` | primary hover |
| `--on-primary` | `#ffffff` | `#10201c` | text on primary fill |
| `--primary-tint` | `#eef4f2` | `#17302a` | selected checkbox row, info banner |
| `--bg` | `#f7f7f5` | `#17191c` | page background (neutral, not blue-tinted) |
| `--card` | `#ffffff` | `#1f2226` | surface |
| `--text` | `#1c1e21` | `#e8eaed` | body text (16.71:1 on white) |
| `--muted` | `#5a6068` | `#a7adb6` | secondary text (6.35:1 on white) |
| `--border` | `#d9dbdd` | `#33373d` | 1px dividers/card borders |
| `--border-strong` | `#8a9099` | `#6b727c` | input borders |
| `--ok` / `--ok-bg` | `#177245` / `#e7f6ee` | `#6fce9f` / `#17301f` | fewer signals (5.33:1) |
| `--warn` / `--warn-bg` | `#8a5a12` / `#fdf3e0` | `#e8b34b` / `#33270f` | verify carefully (5.37:1) |
| `--high` / `--high-bg` | `#c2410c` / `#fdeee4` | `#f08a4b` / `#38200f` | high caution (4.57:1) |
| `--very` / `--danger-bg` | `#b42318` / `#fdecec` | `#f28b82` / `#3a1714` | very high caution / danger (5.76:1) |

Back-compat aliases kept for older references: `--brand`, `--brand-dark`,
`--brand-hover`, `--brand-tint` map to the primary tokens.

Rules:

- **Flat**: no gradients anywhere, no glow, no shadows except none at all
  in normal UI (borders do the separation). No purple/blue AI gradient.
- **Radius**: one scale — 6px controls/inputs/buttons, 8px cards,
  4px chips. No pill buttons, no pill badges, no score ring/circle.
- **Spacing**: 4/8px scale (`--space-1` … `--space-8`).
- **Type scale** (system font, 16px base): 28px page title, 20px section
  heading, 16px body, 14px secondary/hint, 13px chip. Tabular numbers
  for scores/stats/points.
- **Buttons**: normal sizes, min-height 44px (48px primary actions),
  primary = filled primary, secondary = white + 1px strong border,
  ghost = text button. Focus: 2px primary outline, 2px offset.
- **Icons**: inline SVG line icons only (brand shield-check mark,
  stroke 1.8, `currentColor`). No emoji icons anywhere.
- **Result**: flat score block (large tabular number + `/100`, 4px
  semantic left border), thin flat meter bar, signals as divider rows
  with right-aligned points; critical/positive rows get a semantic
  left border + tint. Level always also written as text.
- **Header**: white flat bar, 1px bottom border, brand mark + name left,
  segmented English | தமிழ் control right; account nav as plain
  secondary buttons under a hairline. Intro is plain text on the page
  background — steps as a numbered list with hairline separators.
- **Dark mode**: `prefers-color-scheme: dark` token set above (new in
  this redesign; the app had no dark mode before). All text pairs
  verified AA in both schemes.
- Accessibility unchanged and kept: AA contrast, visible focus,
  ≥44px targets, labels, aria-live result, meter aria, reduced motion,
  skip link, mobile-first fluid layout (max content width 820px).

### 14.3 AI-look elements removed

Blue gradient hero → flat white header + plain intro; translucent white
chips on the gradient → hairline step list; pill buttons → 6px radius
rectangles; saturated pill badges → outlined tinted chips; score circle
ring → flat score block; blue-tinted neutrals (`#f4f6fb`, `#17203a`) →
neutral greys; tinted stat cards → bordered stat cells with dividers;
boxed signal/report cards → divider rows; oversized hero type → 28px
tool title; shadow tokens → removed; hardcoded level hexes in JS →
semantic CSS variables (so dark mode works).

### 14.4 Verification

- `test/design.test.js` (in `npm test`): scans `public/` CSS/HTML/JS for
  gradients, emoji icons, shadow/glow, pill radius on buttons/badges and
  hardcoded brand hexes; asserts primary/semantic tokens exist in CSS
  and in this document, dark-mode block present, inline SVG brand mark
  present, theme colours match the primary.
- Full suite green; production smoke locally (health, home, trust pages,
  guest check in English and Tamil).
- Honest limit: owner's phone visual check still pending; not claimed.
