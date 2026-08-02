# Requirements — Patient Check-in Queue (CRA-189)

**Source:** Jira [CRA-189](https://devdeep33.atlassian.net/browse/CRA-189) (project: CareQueueApp / CRA) and Confluence [User Story: Patient Check-in Queue](https://devdeep33.atlassian.net/wiki/spaces/mmlearning/pages/32112642/User+Story+Patient+Check-in+Queue) (mmlearning space). Both sources are a thin/draft story that explicitly defers scope to this document.

**Status:** Draft scaffold — `app/` currently has no existing check-in/queue feature (fresh Vite React scaffold only), so this requirements set defines the feature from scratch. No prior `docs/requirements.md` convention existed in this repo to reconcile with.

---

## Story Summary

- **As a** patient
- **I want to** check in (via kiosk or web) and see my live position in the queue
- **So that** I know how long I'll wait

**Context:** CareQueueApp patients currently have no visibility into wait times after arriving at a clinic. This story introduces a check-in flow and a live queue-position / estimated-wait view.

---

## Functional Requirements

1. A patient can check in for a visit by providing identifying information (e.g., name + date of birth, or a confirmation/appointment code) via a web check-in screen. (Kiosk is a supported entry point using the same web flow on a shared device; no separate kiosk-only UI is required for this story.)
2. On successful check-in, the system assigns the patient a queue ticket (position number) and records a check-in timestamp.
3. If the patient's identifying information does not match an existing appointment/record, the system displays a clear error and allows retry (does not silently fail or crash).
4. After check-in, the patient sees a status view showing:
   a. Their current position in the queue (e.g., "You are #4 in line").
   b. An estimated wait time, computed from the average time-per-patient for that queue/provider (simple rolling average is acceptable for v1; no ML-based prediction).
5. The queue position and estimated wait update automatically without the patient needing to manually refresh the page (polling is acceptable for v1; WebSockets/SSE are a future optimization, not required).
6. When a patient ahead in the queue is called/served, all remaining patients' positions decrement and their view updates accordingly.
7. A patient can cancel their check-in (leave the queue) before being called, which removes them from the queue and frees their position for others.
8. Staff-side queue advancement (calling the next patient, marking a patient as seen/no-show) is out of scope for this story — assumed to be handled by an existing/future staff-facing feature; the patient-facing queue view only needs to reflect changes, not include the mechanism to make them (see Out of Scope).
9. Each check-in is scoped to a single clinic/queue (multi-location selection, if needed, happens before/at check-in, not shown in this story's UI unless the clinic is unambiguous from context, e.g., single-tenant deployment).
10. Duplicate check-in attempts for the same patient/appointment on the same day are prevented or clearly flagged (system shows existing queue position instead of creating a second ticket).

## Non-Functional Requirements

- **Performance:** Queue position/wait-time view should update within 5 seconds of a change in queue state (via polling interval or push). Check-in submission should complete and return a queue position within 2 seconds under normal load.
- **Accessibility:** Check-in and queue-status screens must be usable via keyboard and screen reader (WCAG 2.1 AA), given kiosk/public-terminal usage by patients with varying abilities.
- **Security/Privacy:** Only minimal identifying information necessary to match a patient to their appointment is collected/displayed; no other patients' names or PII are shown in the shared queue view (positions are anonymized, e.g., ticket numbers, not names, on any shared/kiosk display).
- **Reliability:** Check-in and queue state must be persisted (not held only in client memory) so a page refresh or kiosk reset does not lose the patient's place in line.
- **Usability:** Works on both a shared kiosk device (larger touch targets, session resets after check-in) and a patient's own mobile/web browser.
- **Scalability:** Not Found — the story and available context do not specify expected concurrent patient/queue volume; assume single-clinic scale for v1 pending clarification.

## Out of Scope

- Staff/provider-facing queue management UI (calling next patient, marking seen/no-show, reordering queue) — Not Found in story; assumed to be a separate feature.
- Multi-location / multi-clinic queue switching UI — Not Found in story.
- SMS/push notifications when a patient's turn is near — Not Found in story; not mentioned as a requirement.
- Appointment scheduling/booking (this story assumes an appointment or walk-in record already exists to check in against) — Not Found in story.
- Kiosk-specific hardware integration (e.g., ID scanning, printing a paper ticket) — Not Found in story.
- Payment or insurance verification at check-in — Not Found in story.
- Real-time push (WebSocket/SSE) delivery of queue updates — deferred; polling accepted for v1.

## Acceptance Criteria

**AC1 — Successful check-in**
- Given a patient has a valid appointment/record for today
- When they submit matching identifying information on the check-in screen
- Then they receive a queue ticket/position and are shown a confirmation with their position and estimated wait

**AC2 — Failed check-in match**
- Given a patient enters identifying information that does not match any appointment/record
- When they submit the check-in form
- Then the system shows a clear, non-technical error message and allows them to retry without losing entered data unnecessarily

**AC3 — Live queue position updates**
- Given a patient has checked in and is viewing their queue status
- When another patient ahead of them in the queue is served/removed
- Then the patient's displayed position decreases and the estimated wait updates within 5 seconds, without requiring a manual page refresh

**AC4 — Duplicate check-in prevented**
- Given a patient has already checked in for today's appointment
- When they attempt to check in again with the same identifying information
- Then the system shows their existing queue position instead of creating a duplicate ticket

**AC5 — Patient leaves the queue**
- Given a patient has checked in and is waiting
- When they choose to cancel/leave the queue
- Then they are removed from the queue, their position is freed, and subsequent patients' positions update accordingly

**AC6 — Anonymized shared display**
- Given multiple patients are checked in and viewing a shared/kiosk queue display
- When the display renders the queue
- Then no patient's name or other PII is shown to other patients — only anonymized ticket numbers/positions
