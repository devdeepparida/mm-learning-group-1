# Architecture — Patient Check-in Queue (CRA-189)

**Status:** Approved (Step 2), revised during Step 3 Design Review — see `docs/design-review.md`.
**Input:** `docs/requirements.md` (approved).

## Baseline: What Actually Exists Today

Before proposing anything, the current repo state was confirmed directly
(not assumed from the org-level tech-stack table):

- `app/` is an **unmodified Vite + React 19 scaffold**. `App.jsx` is the
  default demo/counter page; `package.json` only depends on `react` and
  `react-dom` (plus Vite/oxlint dev tooling). There is no router, no HTTP
  client, no state-management library.
- **No backend exists in this repo.** There is no Express server, no
  Prisma schema, no database config, no auth (JWT/bcrypt) code anywhere in
  the tree.
- The org `CLAUDE.md` tech-stack table (React+Tailwind, Node/Express,
  PostgreSQL+Prisma, JWT+bcrypt, Nodemailer) describes the **target**
  stack for CareQueueApp as a whole, not something already built. This
  architecture treats that table as the technology *decision* to build
  toward for this feature, not as existing infrastructure to integrate
  with.

Consequently, this document designs the check-in/queue feature as a new
vertical slice: a Node/Express API + PostgreSQL/Prisma backend, and a
React frontend added to the existing `app/` scaffold — both built from
scratch in the Implementation phase (Step 5), per this architecture.

## Scope Recap (from requirements)

In scope: web/kiosk check-in against an existing appointment/record,
queue ticket assignment, polling-based live position + estimated-wait
view, patient-initiated cancel/leave-queue, duplicate check-in handling,
anonymized shared/kiosk display, single-clinic v1.

Out of scope (per requirements): staff-facing queue advancement UI,
multi-location switching, notifications, appointment booking itself,
kiosk hardware integration, payments, WebSocket/SSE push.

Note: requirement #6 ("when a patient ahead is called, positions
decrement") and staff advancement being out-of-scope together imply an
**advancement mechanism must exist server-side** even though its UI does
not. This architecture includes a minimal internal API for that
transition (called by an existing/future staff feature, a script, or an
admin/ops tool) so the patient-facing behavior is testable and correct
end-to-end, without building any staff UI.

## Component Diagram

```mermaid
flowchart TB
    subgraph Client["Patient Client (kiosk or personal device)"]
        CheckinUI["Check-in Form\n(React)"]
        StatusUI["Queue Status View\n(React, polling)"]
        SharedUI["Shared/Kiosk Display\n(anonymized, React)"]
    end

    subgraph API["Queue API (Node.js + Express)"]
        CheckinEP["POST /checkins"]
        StatusEP["GET /checkins/:ticketId"]
        CancelEP["DELETE /checkins/:ticketId"]
        AdvanceEP["POST /queues/:queueId/advance\n(internal — staff/future feature)"]
        Validator["Appointment Matcher\n+ Duplicate Check"]
        QueueSvc["Queue Service\n(position calc, wait estimate)"]
    end

    subgraph Data["Persistence"]
        DB[("PostgreSQL\nvia Prisma ORM")]
    end

    subgraph External["Existing Systems (assumed)"]
        Appointments[("Appointment / Patient\nrecords")]
    end

    CheckinUI -->|"submit name+DOB or code"| CheckinEP
    StatusUI -->|"poll every 3-5s"| StatusEP
    SharedUI -->|"poll every 3-5s"| StatusEP
    CheckinUI -->|"cancel action"| CancelEP

    CheckinEP --> Validator
    Validator --> Appointments
    Validator --> QueueSvc
    StatusEP --> QueueSvc
    CancelEP --> QueueSvc
    AdvanceEP --> QueueSvc
    QueueSvc --> DB
```

## Data Flow (Check-in → Live Status → Advancement)

1. Patient submits name+DOB (or confirmation code) on `CheckinUI`.
2. `POST /checkins` validates against the appointment/record source
   (`Validator`), checks for an existing open ticket for the same
   patient/appointment/day (duplicate handling), and if valid, creates a
   `QueueEntry` row (persisted immediately — satisfies the reliability
   NFR) and returns a ticket ID + current position + estimated wait.
3. `StatusUI` polls `GET /checkins/:ticketId` every 3–5 seconds (within
   the 5s update-latency NFR budget, leaving margin for network/render
   time) and re-renders position/estimated wait on each response.
4. When a `QueueEntry` ahead in the same queue is marked `served` or
   `cancelled` (via `AdvanceEP` or `CancelEP`), `QueueSvc` recalculates
   position for all remaining `waiting` entries in that queue. The next
   poll from any affected `StatusUI` picks up the new position — no push
   mechanism needed for v1. (Design Review, Step 3: this recalculation
   plus the status-transition write is wrapped in a single DB transaction
   with a row lock on the affected `queueId` — e.g., `SELECT ... FOR
   UPDATE` on the queue's `waiting` rows — so a concurrent advance and
   cancel on the same queue cannot interleave and produce an incorrect
   `positionSnapshot`.)
5. Patient-initiated `DELETE /checkins/:ticketId` sets status to
   `cancelled`, freeing the position for others (AC5).
6. `SharedUI` (kiosk board) polls a queue-level endpoint (reusing
   `StatusEP`'s queue listing) and renders **ticket numbers/positions
   only** — no names or other PII (AC6).

## Component Responsibility Table

| Component | Responsibility | Notes / Tech |
|---|---|---|
| Check-in Form (React) | Collect name+DOB or confirmation code; client-side validation (required fields); submit to API; show inline, non-technical error on mismatch without clearing entered data (AC2) | Built in `app/src`; a new route/page, e.g. `/checkin` |
| Queue Status View (React) | Poll for and display current position, estimated wait, and a cancel/leave action; accessible markup (labels, live region for updates) | Polling via `fetch`/interval hook, e.g. 3–5s; `aria-live="polite"` region for position/wait updates |
| Shared/Kiosk Display (React) | Read-only anonymized board of ticket numbers/positions for the current queue; no patient names | Same polling mechanism, filtered/served fields only |
| Queue API (Express) | HTTP surface: create check-in, get status, cancel, and an internal advance endpoint; input validation; error responses | Node.js + Express, per target tech stack |
| Appointment Matcher | Look up appointment/patient record by name+DOB or code; distinguishes "no match" (AC2) from "match" | Depends on an appointments data source — assumed to exist per requirements ("appointment or walk-in record already exists"); if no real appointments table exists yet, this component owns a minimal seed/stub table until a booking feature supplies real data |
| Queue Service | Core business logic: assign next position on check-in, detect duplicates, recompute positions on advance/cancel, compute rolling-average estimated wait per queue | Plain Node module/service layer, unit-testable independent of Express |
| Persistence (PostgreSQL + Prisma) | Durable storage for `QueueEntry` (and minimal `Appointment`/`Patient` reference data); source of truth so refresh/kiosk reset doesn't lose state (reliability NFR) | Prisma schema + migrations |
| Internal Advance Endpoint | Transition a `QueueEntry` to `served`/`no_show`, triggering position recalculation for the rest of the queue | Not exposed in any UI built by this story; intended for a future staff-facing feature or an ops/test script — access should still require auth (see Security below) even though its UI is out of scope |

## Data Model (initial)

```
QueueEntry
  id                uuid (pk)
  queueId           string          // scopes entry to one clinic/queue (req #9)
  appointmentId     string (fk, nullable if walk-in code flow)
  ticketNumber      int             // anonymized display value (AC6)
  status            enum(waiting, served, cancelled, no_show)
  checkedInAt       timestamp
  servedAt          timestamp (nullable)
  cancelledAt       timestamp (nullable)
  positionSnapshot  int             // last computed position, cached for fast reads
  createdAt / updatedAt

  // Design Review (Step 3): enforce AC4 atomically at the DB layer, not
  // only in application code, to close a race-condition gap (two
  // near-simultaneous check-in requests for the same appointment).
  -- unique partial index: (appointmentId) WHERE status = 'waiting'

Appointment (reference; may be a stub/seed table for v1 if no booking
feature exists yet)
  id                uuid (pk)
  patientName       string
  dateOfBirth       date
  confirmationCode  string (nullable)
  queueId           string
  visitDate         date

QueueStats (new — added in Design Review, Step 3)
  queueId           string (pk)
  avgWaitMinutes     float   // rolling average of (servedAt - checkedInAt),
                              // updated on each `served` transition, not
                              // recomputed from a full scan on every poll
  updatedAt         timestamp
```

`ticketNumber` (not patient name) is the only value ever rendered on the
shared/kiosk display, directly satisfying the anonymization requirement.
Position is derived by counting `waiting` entries in the same `queueId`
with an earlier `checkedInAt`, then cached in `positionSnapshot` and
recalculated whenever any entry in that queue changes status — this keeps
`GET` requests cheap under polling load.

## API Surface

| Method & Path | Purpose | Key responses |
|---|---|---|
| `POST /checkins` | Submit identifying info, create or return existing ticket | 201 + `{ticketId, position, estimatedWaitMin}`; 404-style "no match" error (AC2); 200 + existing ticket if duplicate (AC4) |
| `GET /checkins/:ticketId` | Poll current position/estimated wait for one ticket | 200 + `{position, estimatedWaitMin, status}`; 404 if cancelled/unknown |
| `DELETE /checkins/:ticketId` | Patient leaves the queue | 204; triggers recalculation of remaining entries (AC5) |
| `GET /queues/:queueId/board` | Anonymized list of ticket numbers/positions for shared display | 200 + array of `{ticketNumber, position}` only — never patient identifying fields (AC6) |
| `POST /queues/:queueId/advance` | Mark the current front-of-queue entry as served/no-show | Internal use only (no UI in this story); resolved in Design Review (Step 3): requires a static shared-secret API key in an `X-Internal-Api-Key` header, checked by Express middleware against a server-side env var (`INTERNAL_API_KEY`); interim measure until a real staff-facing auth/session model exists, and should also be deployed on a network path not reachable from the public patient-facing client (e.g., internal-only route or reverse-proxy rule) |

## Key Technology Decisions

| Decision | Reasoning |
|---|---|
| **Polling, fixed 4s base interval with ±500ms client-side jitter, not WebSocket/SSE** | Requirements explicitly defer real-time push to a future optimization and only require "within 5 seconds." Resolved in Design Review (Step 3): a single fixed interval was under-specified — 4s (midpoint of the 3–5s range) leaves margin against the 5s NFR budget for network/render time, and per-client jitter avoids every waiting patient's device polling in lockstep (thundering-herd risk against `positionSnapshot`/`QueueStats` reads). Interval is a server-supplied config value (not hardcoded in the client) so it can be tuned once real concurrent-patient volume is known. |
| **Node.js + Express for the API** | Matches the org's declared target backend stack; a small, well-understood REST surface is sufficient for this feature's needs (no need for GraphQL/tRPC complexity). |
| **PostgreSQL + Prisma for persistence** | Matches the target stack; relational model fits `QueueEntry`/`Appointment` well, and Prisma migrations give a clear audit trail for schema changes as the feature evolves (e.g., later adding staff advancement UI). |
| **Cached `positionSnapshot` recalculated on state change, rather than computing position on every poll from scratch** | Keeps `GET` cheap under repeated polling from every waiting patient's device, avoiding O(n) recomputation per request; recalculation only happens on the less-frequent write path (check-in, cancel, advance). |
| **Server-side rolling average for estimated wait (per queue)** | Requirements explicitly call for "simple rolling average... acceptable for v1; no ML-based prediction" — avoids over-engineering; computed from recent `servedAt - checkedInAt` durations for the same `queueId`. |
| **No JWT-based patient auth for check-in itself** | Requirements ask for minimal identifying information (name+DOB or code) to match an existing appointment, not an authenticated patient account/session. A lightweight, unguessable `ticketId` (UUID) in the URL is the patient's de facto session token for polling their own status — no login flow needed for this story. The org's JWT+bcrypt stack remains reserved for any staff-facing/internal endpoints (e.g., the advance endpoint) where real authorization is needed. |
| **Single `queueId` scoping field rather than a multi-tenant/location model** | Requirements mark multi-location selection UI as out of scope and assume single-clinic deployment for v1; `queueId` still exists as a field so the schema doesn't need a breaking change if multi-location is added later. |
| **Frontend stays in existing `app/` Vite/React scaffold; add a router** | Reuses the already-scaffolded app rather than starting a second frontend project. A router (e.g., React Router) will be introduced in Step 5 to add `/checkin`, `/status/:ticketId`, and `/board/:queueId` routes alongside the existing default page. |

## Non-Functional Requirements — How This Design Satisfies Them

- **Performance (5s update, 2s check-in):** Polling interval (3–5s) plus
  cached `positionSnapshot` keeps read queries fast; check-in write path
  is a single validation lookup + one insert, well within 2s under
  single-clinic load.
- **Accessibility (WCAG 2.1 AA):** Status view uses an `aria-live` region
  for position/wait so screen readers announce updates without focus
  theft; forms use proper `<label>` associations and large touch targets
  for kiosk use (implementation detail, enforced in Step 5/6).
- **Security/Privacy:** Check-in collects only name+DOB or a code (no
  broader PII); shared board endpoint (`/queues/:queueId/board`) is
  schema-restricted to `ticketNumber`/`position` only, so there's no
  accidental leakage even if a client renders the raw response; internal
  advance endpoint requires authorization even without a built UI.
- **Reliability:** All queue/check-in state lives in PostgreSQL from the
  moment of check-in, not client memory — a kiosk reset or page refresh
  just re-fetches the same `ticketId`'s state.
- **Usability (kiosk + personal device):** Same React components serve
  both; kiosk-specific styling (larger targets, post-check-in
  session/state reset) is a CSS/behavioral concern layered on the shared
  `CheckinUI`, not a separate app.
- **Scalability:** Explicitly "Not Found" in requirements; this design
  assumes single-clinic v1 scale and does not attempt premature
  horizontal-scaling solutions (e.g., no caching layer, no queue/broker
  introduced yet).

## Open Questions Resolved in Design Review (Step 3)

The three open questions carried out of Step 2 were reviewed and resolved
with concrete, actionable decisions (see `docs/design-review.md` for the
full rationale):

1. **Appointment data source:** Proceed with a stub/seed `Appointment`
   table (Prisma model, populated via a `seed` script with representative
   dev/test data), explicitly labeled interim. The `Appointment Matcher`
   component owns this table behind its existing interface so a future
   real booking-system integration is a swap of the matcher's data-access
   implementation, not a schema/API change.
2. **Internal advance endpoint auth:** Static shared-secret API key via
   `X-Internal-Api-Key` header, validated by Express middleware against an
   `INTERNAL_API_KEY` env var; interim until a real staff auth/session
   model is built, and the route should also be deployed so it is not
   reachable from the public patient-facing path.
3. **Polling interval:** Fixed 4s base interval with ±500ms per-client
   jitter, server-configurable, revisited once concurrent-patient volume
   data exists.

Two additional gaps surfaced in Design Review are captured directly above:
a DB-level unique partial index enforcing AC4 (duplicate check-in)
atomically, and a per-queue transaction/row-lock around the
advance/cancel + position-recalculation write path to prevent race
conditions, plus a `QueueStats.avgWaitMinutes` cached field so estimated
wait is not recomputed from a full scan on every poll.
