# Vacation Management App

Web app to manage vacation requests with two roles: **Requester** (submits and follows requests) and **Validator** (reviews them). Includes a shared **team calendar**.

| Layer | Tech |
|---|---|
| Frontend | Vue 3, Vue Router, Pinia, Axios, shadcn-vue + Tailwind CSS (Vite) |
| Backend | Node.js on a small **event-driven framework** (`node:http` + event bus, **no Express**) |
| Database | PostgreSQL + TypeORM |
| Tests | `node:test` (backend), Vitest (frontend) |

```
/backend    Node.js API        (own package.json)
/frontend   Vue 3 application  (own package.json)
```

## Install and run

Requirements: Node.js 20+ (built on 24), a running PostgreSQL (no Docker needed).

### 1. Database + backend
```bash
cd backend
npm install
cp .env.example .env        # then set DB_PASSWORD (and DB_USER / DB_HOST if different)
npm run setup               # creates the database, the tables and the demo data
npm start                   # API on http://localhost:3000   (npm run dev = auto-reload)
```
`npm run setup` is idempotent (`db:create` then `seed`). Tables are created from the TypeORM entities.

### 2. Frontend
```bash
cd frontend
npm install
npm start                   # http://localhost:5173  (Vite proxies /api to :3000)
```
If the API runs elsewhere: `VITE_API_PROXY=http://host:port npm start`.

### Demo accounts (password for all: `Password123!`)
| Role | Email |
|---|---|
| Validator | `validator@example.com` |
| Requester | `alice@example.com`, `bob@example.com`, `carol@example.com` |

The login page has one-click buttons that fill these in. Seeded vacations are relative to today, so the calendar is never empty. Alice and Bob overlap on purpose (see feature 4).

## Tests
```bash
cd backend  && npm test     # 77 tests, no database needed
cd frontend && npm test     # 28 tests
```
Backend tests boot the **real app** (HTTP → event bus → handlers → rules) on an ephemeral port with in-memory repositories, so they run in ~0.3 s and need no PostgreSQL. They cover:
- the 6 business rules, both as pure functions and end to end through the API (status codes and error codes);
- authentication: login, wall on every endpoint, forged / expired / unknown-user tokens;
- the team calendar endpoint (range filter, Rejected hidden, role access);
- the 5 extra features;
- the framework itself (event bus, router).

Frontend tests cover calendar math, the route guard (login wall + role pages) and the request form (validation, working-day preview, balance warning).

## Business rules (backend)
| # | Rule | Where |
|---|---|---|
| 1 | End date on or after start (one-day allowed) | `assertValidRange` |
| 2 | No overlapping requests for the same user (Pending + Approved; Rejected free their dates) | `assertNoOverlap` |
| 3 | No requests in the past | `assertNotInPast` |
| 4 | Only Pending requests can be edited/cancelled, only by the owner | `assertOwnerCanModify` |
| 5 | Rejection needs a comment | `assertRejectComment` |
| 6 | Only validators approve/reject | `assertCanReview` + route roles |

All live in `backend/src/modules/vacations/vacation.rules.js` as pure functions. Overlap checks run inside a transaction holding a per-user advisory lock, so two parallel requests cannot both pass.

## API
```
POST /api/auth/login              GET  /api/auth/me
POST /api/vacations               GET  /api/vacations/mine        GET /api/vacations/balance
PATCH|DELETE /api/vacations/:id   (owner, Pending only)
GET  /api/vacations               (validator: ?status&userId&page&pageSize)
POST /api/vacations/:id/approve | /reject    (validator; reject needs {comment})
GET  /api/vacations/:id/conflicts | /history
GET  /api/calendar?from=&to=      GET /api/calendar/export?from=&to=   (.ics)
GET  /api/users                   GET /api/notifications   POST /api/notifications/read-all
```
Errors: `{ "error": { "code": "OVERLAPPING_REQUEST", "message": "…" } }` with 400 / 401 / 403 / 404 / 409 / 422.

## My 5 extra features
| # | Feature | What | Why | Try it |
|---|---|---|---|---|
| 1 | **Audit trail** | Every create / edit / cancel / approve / reject is logged with actor, time and comment, shown as a timeline. | Decisions must be traceable; requesters see who decided what. | Open a request's clock icon (requester) or its dialog (validator / calendar). |
| 2 | **Notifications** | Bell in the header: validators are told about new requests, requesters about approval/rejection (with the comment). Built purely on domain events. | Nobody has to keep refreshing a page to learn the outcome. | Log in as Bob, submit; log in as Victor, see it; approve; log back in as Bob. |
| 3 | **Vacation balance** | 20 working days (Mon–Fri) per year (`ANNUAL_ALLOWANCE_DAYS`). Shown as a progress bar; a request over the remaining days is refused (`ALLOWANCE_EXCEEDED`). Requests spanning two years are split per year. | A real vacation system needs a budget, and weekends should not eat it. | "My requests" page, left column. Try a 30-day request. |
| 4 | **Team-conflict warning** | When a validator opens a Pending request, colleagues off in the same days are listed. | Approving blindly can leave the team empty. | Victor → Review → Bob's pending request → Alice's overlapping week is shown. |
| 5 | **iCal export** | "Export .ics" on the calendar downloads approved team vacations (next 12 months) as all-day events. | Lets people overlay team absences on Google / Outlook / Apple calendar. | Calendar page → Export .ics. |

## UI / UX
Designed for a clean HR-tool feel (blue/slate palette, Fira Sans, shadcn-vue). Checked with automated tooling, not just by eye:
- **Accessibility:** axe-core (WCAG 2.1 AA + best practices) reports **0 violations** on login, requests, review, calendar (month/week) and the dialogs, at desktop and 390 px mobile widths. Skip link, labelled icon buttons, `aria-live` results, status shown with an icon **and** colour (never colour alone), 44 px touch targets on touch devices, `prefers-reduced-motion` respected.
- **Responsive:** no horizontal scroll at 390 px (verified by script); calendar chips collapse to initials, tables fold status under the dates.
- **Feedback:** skeleton loading, empty states with guidance, inline validation after blur, a live "N working days" preview in the request form, confirmation dialog before cancelling, toasts for results.
- **Screenshots:** `screenshots/1-before-redesign` and `screenshots/2-after-redesign` (every page, dialog, error state, mobile), generated by a Playwright script.

## Technical decisions
- **"Common Event Framework".** I could not find a public library with that name. I implemented the idea in `backend/src/framework` (~200 lines): an **event bus** built on Node's own [`events`](https://nodejs.org/api/events.html) module (`EventEmitter`) with two message kinds — *requests* (`vacation.create`, exactly one handler answers) and *domain events* (`vacation.approved`, any number of listeners). Routes are declarative data (`{ method, path, request, roles }`) that map HTTP onto bus requests. The audit trail and notifications are plain listeners, so the vacation handlers know nothing about them. If the team's framework has a specific API, only `framework/` and the module wiring would change; rules, repositories and tests stay.
- **No Express, no Docker, no Command pattern.** Plain `node:http`; handlers are ordinary functions registered by name.
- **Feature modules** (`modules/<name>/`): `*.module.js` (handlers + routes + listeners as data), `*.repository.js` (TypeORM), `*.rules.js` (pure). `compose.js` is the single composition root; repositories are injected, which is what makes the fast in-memory tests possible.
- **Dates are `YYYY-MM-DD` strings** end to end (`date` column, JSON, UI). No `Date` objects in business logic, so no timezone bugs; ISO strings compare correctly as text.
- **JWT (HS256)** carries only the user id; the user is reloaded on every request, so a changed role or deleted account applies immediately. Login errors do not reveal whether an email exists.
- **Hardening (no Express/helmet, so done by hand in `framework/app.js`):** security headers on every response (`nosniff`, `X-Frame-Options: DENY`, a locked-down CSP, `no-store`); login brute-force limit (5 failed attempts per minute per client address **and account**, counted when the attempt starts so parallel bursts cannot overshoot; then `429` + `Retry-After`; a success resets only that pair; tune with `LOGIN_MAX_FAILURES` / `LOGIN_WINDOW_SECONDS`); login does the same bcrypt work for unknown emails (no timing leak); `GET /api/health` checks the database with a 2 s timeout (`200` / `503`) for monitors.
- **A missing, short or `.env.example` `JWT_SECRET` is never used**: the API generates a random one for that run (with a warning), so a copied placeholder cannot be used to forge tokens.
- **Concurrency:** create, edit, cancel, approve and reject all take the same per-owner PostgreSQL advisory lock inside one transaction, so a validator's approval cannot be lost or reverted by a simultaneous edit/cancel (covered by `tests/concurrency.api.test.js`).
- **Roles enforced twice:** coarse per-route `roles`, plus the business rule inside the handler.
- **Calendar entries hide the private `reason`** (the whole team can read the calendar).
- **TypeORM `EntitySchema`** instead of decorators: plain JavaScript, no build step.
- **Frontend:** one Pinia store per concern (`auth`, `vacations`, `review`, `calendar`, `notifications`), an Axios instance with token/401 interceptors, global router guard for the login wall and role pages. The calendar grid is hand-built (no calendar library) — month and week views share one component.
- **Validation is mirrored** in the browser for instant feedback, but the backend is the authority.

## Known limitations
- Tables are created with TypeORM `synchronize` for a one-command setup; production should use migrations.
- JWT is stored in `localStorage` (simple, exposed to XSS); an httpOnly cookie + CSRF protection would be stronger. No refresh tokens. The login rate limiter is in-memory and keyed by socket address (single process; behind a reverse proxy it would need the proxy's real client IP).
- Public holidays are not excluded from working days; only weekends.
- Validators do not request vacations themselves; there is no user management UI (users come from the seed).
- Notifications are polled every 30 s (no websockets / email).
- Half-days, multiple teams/departments and time zones are out of scope.
- The calendar lists every person on a day (no "+N more" collapsing); very large teams would need it.
- Frontend has unit/component/store tests but no browser end-to-end tests; the backend tests use in-memory repositories (the PostgreSQL repositories were verified by hand against a real database, not by automated tests).
- "Today" (rule 3 and the calendar highlight) is the server's local date on the API and the browser's local date in the UI; around midnight, or across time zones, the form can disagree with the API by a day. A real deployment would fix one application time zone.
- A Pending request whose start date has already passed can still be approved/rejected (deliberate: a validator may need to clear old requests).

## How I used AI
I worked with Claude Code as a pair programmer: it researched the stack, proposed the plan (`PLAN.md`), generated the code in small steps, and I reviewed each part against the assignment. Concretely it helped with the architecture sketch, boilerplate (entities, repositories, shadcn-vue wiring), and writing tests from the rule list.

**Example where the AI was wrong and was corrected:**
1. The shadcn-vue CLI generated components importing `from "cn"` and expected a `@lucide/vue` icon package; neither resolved in a plain Vite project. The build was run, the failure spotted, and the imports were repointed to `@/lib/utils` (with the right icon package installed) before committing.
2. The "Common Event Framework" was assumed to be a known library. A web search found nothing, so instead of inventing a fake package name the framework was built in-house and the assumption documented above.

> _Add your own example here before submitting — a bug or wrong suggestion you personally caught._
