# Implementation Plan — Patient Check-in Queue (CRA-189)

**Status:** Draft — pending human approval (Step 4 of the Agentic SDLC pipeline).
**Input:** `docs/requirements.md` (approved), `docs/architecture.md` (approved, Step-3-revised), `docs/design-review.md` (approved).

## Baseline Confirmed Before Planning

`app/` was re-checked directly, not assumed, before breaking down tasks:

- `app/package.json` depends only on `react` (^19.2.8) and `react-dom`
  (^19.2.8), plus Vite/oxlint/@types dev tooling. No router
  (`react-router-dom`), no HTTP client, no state-management library.
- `app/src/` contains only the default Vite scaffold: `App.jsx`, `main.jsx`,
  `App.css`, `index.css`, and `assets/` (hero.png, react.svg, vite.svg). No
  `pages/`, `components/`, `api/`, or test files exist yet.
- No backend directory exists anywhere in the repo (no `server/`, `api/`,
  `prisma/`, `.env`, etc.). No Express, Prisma, PostgreSQL, or JWT
  dependency is present in any `package.json` in the tree.

Consequently every backend task below starts from zero (new directory,
new `package.json`, first Prisma schema) rather than extending existing
code, and every frontend task adds new dependencies/files to the existing
`app/` scaffold rather than assuming a router or API client already exists.

## Planning Approach

Tasks are ordered strictly by dependency (a task never appears before
something it needs), not grouped by "backend first, then frontend" as a
rigid rule — though in practice backend foundation work does come first
here because every API task and the frontend's data-fetching hooks depend
on it. Each task is sized as one Dev Assistant work unit (roughly: one
schema change, one endpoint, one page, or one cross-cutting concern).

---

## Task Table

| ID | Description | Files Likely Touched | Depends On | Satisfies | Estimate |
|---|---|---|---|---|---|
| T1 | Scaffold backend project: new `server/` directory, `package.json` (Express, Prisma, cors, dotenv, express-rate-limit), `.env.example` with `DATABASE_URL` and `INTERNAL_API_KEY` placeholders, basic `server/src/index.js` Express app bootstrap (health check route only) | `server/package.json`, `server/.env.example`, `server/src/index.js`, `server/.gitignore` | none | Architecture: "Node.js + Express for the API"; baseline (no backend exists) | S |
| T2 | Define Prisma schema: `QueueEntry`, `Appointment`, `QueueStats` models exactly as specified in architecture's Data Model section, including the `QueueEntry` unique partial index `(appointmentId) WHERE status = 'waiting'` (via a Prisma `@@index`/raw migration SQL, since Prisma doesn't support partial indexes natively — add via a manual migration edit) | `server/prisma/schema.prisma`, `server/prisma/migrations/*` | T1 | Data Model section; AC4 (DB-level enforcement); Design Review Finding #1 (agreed decision #4) | M |
| T3 | Write Prisma seed script populating stub `Appointment` records (representative name+DOB and confirmation-code combinations, `visitDate` = today, plus a couple with other dates to test the "today only" boundary) and 1-2 `queueId` values for local/dev/test use | `server/prisma/seed.js`, `server/package.json` (seed script entry) | T2 | Open Question #1 resolution ("stub/seed Appointment table... populated via a seed script") | S |
| T4 | Implement Queue Service module (plain, unit-testable, no Express): `assignNextPosition`, `computePosition` (count `waiting` rows in a `queueId` with earlier `checkedInAt`), `computeEstimatedWait` (read `QueueStats.avgWaitMinutes`), `recalculatePositions(queueId)` — wraps `waiting` row reads/writes in a Prisma transaction with `SELECT ... FOR UPDATE` row locking scoped to that `queueId`, `updateQueueStatsOnServed(queueId, waitMinutes)` (rolling average update) | `server/src/services/queueService.js`, `server/src/services/queueService.test.js` | T2 | Data Flow step 4 (transactional recalculation); Design Review Finding #3 (agreed decision #5); Data Model `QueueStats` (agreed decision #6) | M |
| T5 | Implement Appointment Matcher module: lookup by name+DOB or confirmation code + `visitDate = today` + `queueId`; returns match/no-match; designed as a swappable interface (single exported function/class) per Open Question #1 resolution so a future real integration only swaps the implementation | `server/src/services/appointmentMatcher.js`, `server/src/services/appointmentMatcher.test.js` | T3 | Component Responsibility Table (Appointment Matcher); Open Question #1 resolution; AC1/AC2 | S |
| T6 | Implement `X-Internal-Api-Key` auth middleware: reads `INTERNAL_API_KEY` from env, compares against request header, returns 401 on mismatch/missing; add basic request logging note that this route should not be mounted on any public-reachable path (documented in code comment + README note) | `server/src/middleware/internalApiKey.js`, `server/src/middleware/internalApiKey.test.js` | T1 | Open Question #2 resolution (advance-endpoint auth); Design Review agreed decision #2 | S |
| T7 | Implement rate limiting middleware for `POST /checkins` (per-IP, e.g. `express-rate-limit`, a conservative window/threshold suitable for a single-clinic v1 — documented as tunable) | `server/src/middleware/checkinRateLimit.js` | T1 | Design Review Finding/Risk: "no rate limiting specified on POST /checkins" — explicitly required Step 4/5 task per agreed decision #7, not optional | S |
| T8 | Implement `POST /checkins` route: validates input shape, calls Appointment Matcher (T5), on no-match returns a clear non-technical error (AC2), on match attempts insert via Prisma, catching the unique-partial-index constraint violation (T2) to detect duplicates and return the existing ticket (AC4) instead of erroring; on success calls Queue Service (T4) to assign position and computes estimated wait; mounts `checkinRateLimit` (T7) | `server/src/routes/checkins.js` (POST handler), `server/src/routes/checkins.test.js` | T2, T4, T5, T7 | AC1, AC2, AC4; API Surface `POST /checkins` | M |
| T9 | Implement `GET /checkins/:ticketId` route: reads `QueueEntry` by id, returns 404 if unknown/cancelled, else `{position, estimatedWaitMin, status}` from cached `positionSnapshot`/`QueueStats` | `server/src/routes/checkins.js` (GET handler) | T2, T4 | AC3 (poll target); API Surface `GET /checkins/:ticketId` | S |
| T10 | Implement `DELETE /checkins/:ticketId` route: sets status to `cancelled`, `cancelledAt` timestamp, then calls `recalculatePositions` (T4) transactionally for the entry's `queueId`; returns 204 | `server/src/routes/checkins.js` (DELETE handler) | T2, T4 | AC5; API Surface `DELETE /checkins/:ticketId` | S |
| T11 | Implement `GET /queues/:queueId/board` route: returns only `{ticketNumber, position}` array for `waiting` entries in the queue, explicitly excluding any patient-identifying fields at the query/serialization level (not just by convention) | `server/src/routes/board.js`, `server/src/routes/board.test.js` | T2, T4 | AC6; API Surface `GET /queues/:queueId/board`; NFR Security/Privacy | S |
| T12 | Implement `POST /queues/:queueId/advance` route: protected by `internalApiKey` middleware (T6); marks the current front-of-queue `waiting` entry as `served` (or accepts a `status` of `no_show`), sets `servedAt`, updates `QueueStats.avgWaitMinutes` (T4), then calls `recalculatePositions` transactionally for the rest of the queue | `server/src/routes/advance.js`, `server/src/routes/advance.test.js` | T4, T6 | req #6/#8 (advancement mechanism must exist server-side); API Surface `POST /queues/:queueId/advance`; Open Question #2 | M |
| T13 | Wire all routes into the Express app (T1's bootstrap), add centralized error-handling middleware (consistent JSON error shape across all routes, no raw stack traces leaked to clients), add `cors` config scoped to the frontend's dev/prod origin | `server/src/index.js`, `server/src/routes/index.js`, `server/src/middleware/errorHandler.js` | T8, T9, T10, T11, T12 | API Surface (full set); NFR Reliability/Security (no leaking internals in errors) | S |
| T14 | Add `react-router-dom` to `app/`; set up base router in `app/src/main.jsx`/`App.jsx` with routes `/checkin`, `/status/:ticketId`, `/board/:queueId`, preserving (or removing, per product decision at Step 5 kickoff) the existing default scaffold page at `/` | `app/package.json`, `app/src/main.jsx`, `app/src/App.jsx` | none (parallel to backend track; only needs T13 before it can be wired to a live API, but routing/scaffolding itself has no backend dependency) | Architecture: "add a router... in Step 5"; baseline (no router exists) | S |
| T15 | Build a shared polling hook (`useQueuePolling` or similar): fixed 4s base interval, ±500ms client-side jitter, configurable via a value the API could later supply; used by both Status View and Shared/Kiosk Board | `app/src/hooks/useQueuePolling.js`, `app/src/hooks/useQueuePolling.test.jsx` | T14 | Key Technology Decision: "Polling, fixed 4s base interval... jitter"; AC3; NFR Performance | S |
| T16 | Build Check-in Form page (`/checkin`): name+DOB or confirmation-code input, client-side required-field validation, submit to `POST /checkins` (T8 must be live to integration-test, though the component can be built/unit-tested against a mocked client first), inline non-technical error display on no-match without clearing entered fields (AC2), on success navigate to `/status/:ticketId` | `app/src/pages/CheckinPage.jsx`, `app/src/api/checkinsClient.js`, `app/src/pages/CheckinPage.test.jsx` | T8 (integration), T14 | AC1, AC2; Component Responsibility Table (Check-in Form) | M |
| T17 | Build Queue Status View page (`/status/:ticketId`): uses `useQueuePolling` (T15) against `GET /checkins/:ticketId` (T9), renders position + estimated wait in an `aria-live="polite"` region, includes a cancel/leave button calling `DELETE /checkins/:ticketId` (T10), accessible labels/keyboard support (WCAG 2.1 AA) | `app/src/pages/StatusPage.jsx`, `app/src/pages/StatusPage.test.jsx` | T9, T10, T15 | AC3, AC5; NFR Accessibility; Component Responsibility Table (Queue Status View) | M |
| T18 | Build Shared/Kiosk Display page (`/board/:queueId`): uses `useQueuePolling` (T15) against `GET /queues/:queueId/board` (T11), renders ticket numbers/positions only, kiosk-friendly styling (larger touch targets, no interactive per-patient actions) | `app/src/pages/BoardPage.jsx`, `app/src/pages/BoardPage.test.jsx` | T11, T15 | AC6; NFR Usability (kiosk); Component Responsibility Table (Shared/Kiosk Display) | S |
| T19 | End-to-end integration pass: run backend (T13) + frontend (T16-T18) together locally, verify all 6 ACs manually against the real stack (check-in success, no-match error + retry, live position decrement via a manual `advance` call, duplicate check-in returns existing ticket, cancel frees position, board shows no PII), fix any integration gaps found | touches any file across `server/` and `app/` as needed | T13, T16, T17, T18 | All 6 ACs (integration verification, ahead of formal Step 7 QA) | M |

**Estimate legend:** S = small (roughly a few hours of focused work), M = medium (roughly half a day to a day).

---

## Dependency Order Summary

```
T1 → T2 → T3 → T5 ─┐
        └→ T4 ─────┼→ T8 ─┐
T1 → T6 ────────────┼→ T12 │
T1 → T7 ────────────┘      │
T2,T4 → T9                 │
T2,T4 → T10                ├→ T13 → T19
T2,T4 → T11 ────────────────┘         ↑
T14 (independent) → T15 → T16,T17,T18 ┘
```

T14/T15 (frontend routing + polling hook) have no hard backend dependency
and can be built in parallel with T2-T13; T16-T18 can be built and unit-
tested against mocked API responses in parallel too, but need T8/T9/T10/T11
respectively live for real integration testing, and T19 needs the full
stack.

---

## Blocked Tasks

No task in this plan is blocked from starting — every dependency listed
above is itself a task in this same plan (nothing depends on an external
system, a decision not yet made, or a prior phase's output that doesn't
exist). Two items are explicitly *not* blocking Step 4/5 but are carried
forward as accepted risks per the Design Review, and are called out here
so they are not silently dropped:

1. **Rate limiting on `POST /checkins` (T7)** — this was flagged as a
   tracked risk in Step 3, but the Design Review explicitly marked it a
   **required** Step 4/5 implementation task, not optional. It is included
   above (T7) as a normal, unblocked task feeding into T8. Not listed here
   as "blocked" — listed for visibility that it must not be dropped from
   the Step 5 backlog.
2. **`ticketId`-only access model** — Design Review agreed decision #8
   accepts this as a documented residual risk for v1, not something Step 4
   needs to design a fix for. No task is planned to "fix" this; it is
   intentionally out of scope for CRA-189 and should stay documented (in
   this plan and `docs/design-review.md`) rather than resurface as a
   silent gap.
3. **Appointment Matcher SPOF once a real external system replaces the
   stub** — Design Review agreed decision #9 defers this explicitly to
   when a real integration is built. No Step 4/5 task addresses it; T5
   above only satisfies the *current* stub-table requirement and is
   already designed with a swappable interface so that future work is not
   blocked by today's implementation.

---

## Out-of-Plan Notes for Step 5 Kickoff

- The existing Vite scaffold's default demo page (`App.jsx` counter) is
  not part of any requirement; T14 should make an explicit, visible call
  (flagged to the Dev Assistant/human at Step 5 kickoff) on whether to
  remove it or leave it reachable at `/` alongside the new routes.
- `INTERNAL_API_KEY` and `DATABASE_URL` must be supplied via local `.env`
  (from `.env.example`, T1) in every developer/CI environment before T2's
  migrations or any route depending on the DB can run; this is an
  environment-setup prerequisite, not a task dependency, and should be
  called out in Step 5's README/setup instructions.
