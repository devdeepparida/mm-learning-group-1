---
mode: agent
description: Step 7 - generate and run the verification suite
---
Generate/complete unit and integration tests in `app/src` covering the happy
path and edge cases (missing/empty/"Not Found" states) from
`docs/requirements.md`. Run `cd app && npm test` and `npm run build`, capture
full output. Do a content quality pass on `docs/requirements.md`,
`docs/architecture.md`, `docs/design-review.md`, `docs/impl-plan.md` for
broken links, missing sections, and staleness vs. the final code. Report a
pass/fail summary with raw test output attached.
