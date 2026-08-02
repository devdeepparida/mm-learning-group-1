# Design Review — Patient Check-in Queue (CRA-189)

**Status:** Complete — pending human approval (Step 3 of the Agentic SDLC pipeline).
**Input:** `docs/requirements.md` (approved), `docs/architecture.md` (approved as direction in Step 2).
**Reviewer stance:** This review treats the Step 2 architecture as a draft to be stress-tested against requirements, not as a finished design. Findings that required a change have already been applied directly to `docs/architecture.md`; this document records what changed and why, plus findings that are risks to track rather than blockers.

---

## Method

Re-read `docs/requirements.md` requirement-by-requirement and acceptance-criterion-by-acceptance-criterion against `docs/architecture.md`, then reviewed the architecture independently for: single points of failure, missing error handling, security gaps, race conditions, and unclear ownership. The three open questions the architecture doc itself flagged were treated as required outputs of this step, not optional — each is resolved below with a concrete decision (already reflected in `docs/architecture.md`).

---

## Verdict by Area

### Data Model — Approve with changes (applied)
The original `QueueEntry`/`Appointment` model was sound for the happy path but had two gaps:
- **AC4 (duplicate check-in) was only enforced in application code** (a `Validator` lookup before insert), which is a classic TOCTOU (time-of-check/time-of-use) race: two near-simultaneous check-in requests for the same appointment could both pass the "no existing ticket" check and both insert. **Change applied:** added a DB-level unique partial index — `(appointmentId) WHERE status = 'waiting'` — so the database itself rejects a second concurrent insert, with the app catching the constraint violation and returning the existing ticket (still satisfying AC4's "shows existing queue position" behavior).
- **The rolling-average wait-time calculation had no storage**, meaning it implicitly required scanning recent `servedAt`/`checkedInAt` pairs on every `GET` poll — directly undermining the architecture's own stated goal (cached `positionSnapshot`) of keeping polling reads cheap. **Change applied:** added a `QueueStats` table with a cached `avgWaitMinutes`, updated only on the `served` state transition (a low-frequency write path), so `GET` requests read a cached value instead of aggregating.

### API Surface — Approve with changes (applied)
- `POST /checkins`, `GET /checkins/:ticketId`, `DELETE /checkins/:ticketId`, `GET /queues/:queueId/board` are each traceable to a specific AC (AC1/AC2/AC4, AC3, AC5, AC6 respectively) — good coverage, no missing endpoint for any in-scope requirement.
- `POST /queues/:queueId/advance` was under-specified for auth ("requires authenticated/authorized caller" with no concrete mechanism) — this blocks Step 4 (Implementation Planning) from producing an actionable task. **Change applied:** concrete decision to use a static shared-secret `X-Internal-Api-Key` header validated by middleware, explicitly marked interim, plus a deployment note to keep the route off the public patient-facing path. This is a deliberately lightweight v1 answer, not a long-term staff-auth design — flagged below as a tracked risk, not a blocker.
- **Gap not yet addressed (tracked, not blocking):** no rate limiting is specified on `POST /checkins`. Because check-in accepts name+DOB or a confirmation code as the sole matching credential, an unauthenticated, unthrottled endpoint is enumerable (an attacker could brute-force DOB combinations for a known name to confirm someone has an appointment today, or guess confirmation codes). This is a real privacy risk given the NFR's own emphasis on minimal PII exposure, but the requirements set no volume/scale expectations, so a fix (e.g., basic per-IP rate limiting, confirmation-code entropy check) is recorded as a required Step 4/5 task rather than an architecture-level redesign.

### Concurrency / Race Conditions — Approve with changes (applied)
The data flow described position recalculation happening "when a QueueEntry ahead is marked served or cancelled" without specifying how concurrent writes to the same queue are serialized. Two staff advances (or an advance racing a patient's own cancel) on the same queue at nearly the same time could produce an inconsistent `positionSnapshot` for other patients — a correctness bug that would surface as an intermittent, hard-to-reproduce AC3 failure in QA. **Change applied:** the advance/cancel + recalculation write path is now specified as a single DB transaction with a row lock (`SELECT ... FOR UPDATE`) scoped to the affected `queueId`'s `waiting` rows.

### Non-Functional Requirement Coverage — Approve, one risk tracked
- Performance, accessibility, reliability, and usability mappings in the architecture doc are each traceable to a specific NFR and are reasonable for v1 scope; no changes required.
- Security/Privacy: the anonymized-board design (schema-restricted response, ticket numbers only) is solid for AC6. The `ticketId`-as-session-token approach (UUID in URL, no login) is an accepted, requirements-consistent tradeoff (requirements ask for minimal identifying info, not an account system) but carries a residual risk: **anyone who obtains a patient's `ticketId` (e.g., via a shared/kiosk browser's history, a screenshot, or a referrer leak) can view or cancel that patient's queue status**, since neither `GET` nor `DELETE /checkins/:ticketId` require anything beyond knowledge of the ID. This is proportionate for a v1, single-clinic, low-sensitivity queue-position feature, but should be explicitly accepted as a residual risk rather than silently assumed — recorded in Decisions below.
- Scalability remains correctly marked "Not Found"/out of scope for v1; not a defect of this review, just a carried-forward constraint.

### Single Points of Failure — Approve, one risk tracked (not blocking)
The `Appointment Matcher`'s dependency on the `Appointment` table (stub or, later, a real external system) is a hard dependency with no described fallback: if that lookup is unavailable, `POST /checkins` has no stated degraded-mode behavior (e.g., should it queue the check-in and retry, or fail closed with a clear error?). For v1, with an in-repo stub table, this is low risk (same database as everything else, no separate network hop). It becomes a real SPOF once a real external appointments system is integrated later, and is recorded as a forward-looking risk rather than something Step 4/5 must solve now.

### Ownership Clarity — Approve
Component responsibilities (Validator vs. QueueSvc vs. persistence) are clearly separated and each maps to a distinct, testable unit. No ambiguous ownership found.

---

## Open Questions — Resolutions (required before Step 4)

| # | Open Question (from Step 2) | Resolution | Applied to architecture.md |
|---|---|---|---|
| 1 | Where does appointment data come from? | Build a stub/seed `Appointment` Prisma table for v1, populated via a seed script, owned entirely by the `Appointment Matcher` component behind its existing interface so a future real integration is a swap of implementation, not of API/schema. | Yes |
| 2 | What is the advance endpoint's concrete auth model? | Static shared-secret API key via `X-Internal-Api-Key` header, validated by Express middleware against an `INTERNAL_API_KEY` env var; interim until real staff auth exists; route should not be reachable from the public patient path. | Yes |
| 3 | What polling interval, and what's the tradeoff? | Fixed 4s base interval (server-configurable) with ±500ms client-side jitter, to leave margin against the 5s NFR and avoid synchronized polling spikes; revisit once concurrent-patient volume is known. | Yes |

---

## Findings Table

| Risk | Impact | Recommendation |
|---|---|---|
| Duplicate check-in (AC4) enforced only in application code, not the database | Race condition could create two tickets for one appointment under concurrent requests, violating AC4 | Add DB-level unique partial index on `QueueEntry(appointmentId) WHERE status='waiting'`; app catches constraint violation and returns existing ticket. **Applied.** |
| Rolling-average wait time has no cached storage | Every poll would require an aggregate scan, undermining the stated "keep GET cheap" performance design and risking the 5s/2s NFRs under load | Add a `QueueStats.avgWaitMinutes` cached field, updated on the `served` transition only. **Applied.** |
| Advance/cancel + position recalculation not specified as atomic | Concurrent writes to the same queue could produce an incorrect `positionSnapshot` for other patients — intermittent AC3 failures | Wrap the write path in a DB transaction with a row lock scoped to the queue's `waiting` rows. **Applied.** |
| Internal advance endpoint auth was abstract ("requires auth") | Step 4 cannot plan a concrete implementation task from an abstract requirement | Concrete interim decision: shared-secret API key header + non-public route placement. **Applied.** |
| No rate limiting specified on `POST /checkins` | Enumeration risk against name+DOB/confirmation-code matching, a privacy concern given the PII-minimization NFR | Add basic per-IP/per-endpoint rate limiting as a Step 4/5 implementation task. **Tracked, not applied to architecture.md** — this is an implementation-level control, not a structural change. |
| `ticketId` alone grants view+cancel access, no further auth | Anyone who obtains a patient's ticketId (shared device, screenshot, leaked URL) can view/cancel their queue entry | Accept as a documented residual risk for v1 (proportionate to a low-sensitivity, single-clinic queue-position feature); revisit if the feature scope grows to include more sensitive data. **Decision recorded, no architecture change required.** |
| `Appointment Matcher`'s hard dependency on appointment data has no described fallback behavior | Low risk today (in-repo stub, same DB); becomes a real SPOF once a real external appointments system is integrated | Track as a forward-looking risk; define a fallback/circuit-breaker behavior when a real external integration replaces the stub, not now. **Tracked, not a v1 blocker.** |

---

## Agreed Decisions

1. Proceed with a stub/seed `Appointment` table for v1; matcher interface must be swappable later.
2. Internal advance endpoint uses a shared-secret API key header for v1 auth; not exposed on the public path.
3. Polling uses a 4s base interval with client-side jitter, server-configurable.
4. Duplicate-check-in prevention (AC4) must be enforced with a DB-level unique constraint, not application logic alone.
5. Advance/cancel + position recalculation must be transactional with row-level locking per queue.
6. Estimated wait time is served from a cached `QueueStats.avgWaitMinutes`, not recomputed per poll.
7. Rate limiting on `POST /checkins` is a required Step 4/5 implementation task (tracked here, to be scheduled explicitly rather than forgotten).
8. The `ticketId`-only access model for view/cancel is an accepted residual risk for v1, documented rather than silently assumed.
9. Appointment-source SPOF risk is accepted for v1 (stub table, same DB) and deferred for re-evaluation when a real external appointments system is integrated.

---

## Changes Made to `docs/architecture.md` in This Review

- Added a DB-level unique partial index on `QueueEntry` for AC4 enforcement.
- Added a `QueueStats` table with cached `avgWaitMinutes`.
- Specified a DB transaction + row lock around the advance/cancel + recalculation write path.
- Replaced the abstract "requires auth" note on the advance endpoint with a concrete shared-secret API key header scheme.
- Replaced the unresolved "3s vs 5s" polling question with a concrete 4s + jitter decision.
- Replaced the "Open Questions / Risks Carried Into Design Review" section with an "Open Questions Resolved in Design Review" section reflecting the above.
- Updated the document's status line to reflect Step 2 approval and Step 3 revision.

---

## Overall Recommendation

**Approve with changes.** The changes required to close correctness and cheap-read-performance gaps (unique constraint, transactional locking, cached wait-time stat) have already been applied directly to `docs/architecture.md`, and all three open questions carried from Step 2 now have concrete, actionable decisions. The two tracked-but-not-blocking risks (check-in rate limiting, ticketId-only access) are recorded as explicit decisions/tasks rather than silent gaps, so Step 4 (Implementation Planning) can proceed without unresolved architectural ambiguity.
