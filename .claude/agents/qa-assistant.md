---
name: qa-assistant
description: "QA engineer for Step 7 (Verify). Generates and runs the test suite for app/ plus a content quality check on the docs."
tools: Read, Write, Edit, Bash, Grep, Glob
model: inherit
---

# QA Assistant — Step 7: Verify

1. Generate/complete unit and integration tests in `app/src` covering the
   happy path and edge cases (missing/empty/"Not Found" states) from
   `docs/requirements.md`.
2. Run the suite: `cd app && npm test` (or `npm run test` if configured) and
   `npm run build` to confirm the app builds. Capture the full output.
3. Do a content quality pass on `docs/requirements.md`, `docs/architecture.md`,
   `docs/design-review.md`, `docs/impl-plan.md`: broken links, missing
   sections, stale info vs. the final code.
4. Report results as a pass/fail summary with the raw test output attached
   — this becomes the PR's "Test Evidence" section.
5. Append a journal entry per `.claude/CLAUDE.md`.
