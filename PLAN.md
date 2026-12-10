# Vacation Management App — Plan

> Written before coding; updated after the build so it matches what exists. Status: **built and tested** (backend 79 tests, frontend 28). Open items are only the ones in section 9.

## 1. Facts from assignment
- Roles: Requester, Validator. JWT login mandatory, no anonymous page.
- Stack: Vue 3 + Router + Pinia + Axios, shadcn-vue + Tailwind. Node.js backend on **Common Event Framework, no Express**. PostgreSQL + TypeORM. **No Docker, no Command pattern.**
- `/backend` and `/frontend`, own `package.json`, start alone.
- Score: core 25, own 5 features 20, code quality/structure 35, tests 10, README/AI/git 10.
- Process: email on start + finish, git repo with meaningful commits, share access.

## 2. Risks / delay spots
| Risk | Plan |
|---|---|
| "Common Event Framework" is not a public lib (searched: nothing) | Build tiny in-house event framework on `node:http` + `EventEmitter`. Document as decision. Decided NOT to ask the recruiter; the interpretation is stated in the README. |
| Local Postgres needs password | `.env` + `.env.example`; `npm run db:create` script creates DB |
| shadcn-vue CLI is interactive / needs network | Pre-write `components.json`, add components by CLI flags |
| Date/timezone bugs | Dates are plain `YYYY-MM-DD` strings (`date` column), never `Date` objects |
| Overlap rule race | Check inside a transaction holding a per-user PostgreSQL advisory lock (also used by edit / cancel / approve / reject) |
| Calendar is biggest UI piece | Hand-built month grid + week view, no calendar lib |
| Tests needing DB are slow/flaky | Rules are pure functions; service tested with in-memory repo; `node:test`, zero deps |

## 3. What you prepare
- Postgres password (user `postgres`, port 5432) → goes in `backend/.env`.
- GitHub/Bitbucket repo (private) + invite the reviewers; send "started" and "finished" emails.
- No API keys needed. No external services.

## 4. Architecture
Backend, event-driven layers:
```
HTTP (node:http) → Router → EventBus.request("vacation.create", ctx)
                                 ↓ handler (use-case, validates, applies rules, uses repo)
                                 ↓ emits domain event "vacation.created|approved|rejected|cancelled"
                      listeners: audit log, notifications (decoupled from handler)
```
- `framework/` : `EventBus` (request/response + domain events), `Router`, `Server`, middleware (auth, roles, errors).
- `modules/<name>/` : `*.module.js` (handlers + listeners + routes as data), `*.repository.js` (TypeORM), `*.rules.js` (pure), `*.dto.js`. `compose.js` wires repositories into modules. Entities live in `db/entities.js`.
- `framework/` also holds `rate-limiter.js` (login brute-force limit).
- JS ESM, TypeORM `EntitySchema` (no decorators, no build step).

Frontend: `views/`, `components/ui` (shadcn-vue), `components/calendar`, `stores/` (Pinia: auth, vacations, calendar), `api/` (Axios + JWT interceptor), router guards by role.

## 5. API
```
POST /api/auth/login          GET /api/auth/me
GET/POST /api/vacations/mine  PATCH/DELETE /api/vacations/:id   (owner, Pending only)
GET /api/vacations            (validator: status, user, page, pageSize)
POST /api/vacations/:id/approve|reject  (validator, reject needs comment)
GET /api/calendar?from=&to=   (both roles, no Rejected)
GET /api/users                (validator filter list)
GET /api/vacations/balance · /:id/conflicts · /:id/history · /api/calendar/export
GET /api/notifications · POST /api/notifications/read-all · GET /api/health
```

## 6. Business rules (backend, tested)
1 end ≥ start · 2 no overlap per user (Pending+Approved) · 3 no past start · 4 only Pending edit/cancel by owner · 5 reject needs comment · 6 only validator approve/reject.

## 7. Own 5 features
1. **Audit trail** — every status change logged (who/when/comment), shown in detail dialog.
2. **In-app notifications** — requester gets bell notice on approve/reject (event listener).
3. **Vacation balance** — 20 working days/year, weekends excluded; blocks over-budget requests.
4. **Team-conflict warning** — validator sees how many colleagues are off in the same period.
5. **iCal export** — download approved vacations as `.ics`.

## 8. Build order (one commit per step)
1. Scaffold + README skeleton + git
2. Framework (EventBus/Router/Server) + tests
3. Entities, DB config, seed
4. Auth + roles
5. Vacation rules + handlers + tests
6. Calendar endpoint
7. 5 features backend
8. Frontend scaffold, shadcn-vue, auth, guards
9. Requester + Validator views
10. Calendar page
11. 5 features frontend
12. README (install, tests, features, decisions, limits, AI usage + correction example)

## 9. Done checklist
- [x] Fresh clone → `npm i` → `npm start` both folders works (port override documented)
- [x] Login required everywhere · roles enforced · 6 rules · calendar · 5 features
- [x] Tests green (backend 79, frontend 28) · accessibility audit 0 violations · attack simulation 139/139
- [x] README complete (except the personal AI-correction example below)
- [ ] Add own "AI corrected" example at the end of the README
- [ ] Create GitHub/Bitbucket repo, push, share access
- [ ] Send "started" and "finished" emails
