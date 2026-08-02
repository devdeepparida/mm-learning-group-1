---
mode: agent
description: Step 7 - Playwright CLI (no codegen) to scaffold and run e2e tests, plus unit tests and doc quality check
---
1. Generate/complete unit and integration tests in `app/src` covering the
   happy path and edge cases (missing/empty/"Not Found" states) from
   `docs/requirements.md`.
2. If `app/playwright.config.ts` doesn't exist, scaffold it with the CLI:
   `cd app && npm init playwright@latest -- --quiet --browser=chromium --gitignore`
   then `npx playwright install --with-deps chromium`.
3. Start the app (`npm run dev`). Do **not** use `playwright codegen` —
   read the actual component source under `app/src` for the real roles,
   labels, and text, cross-checked against every flow implied by
   `docs/requirements.md`. Write locators only for elements confirmed in
   that source, then verify them for real via the CLI test runner itself
   (`--debug`/`--ui`/`--trace`), iterating until the spec passes against
   the live app.
4. Scaffold production-ready specs under `app/tests/e2e/<feature>.spec.ts`,
   one file per feature, one behavior per `test()`. Follow these rules:
   - **Do:** `getByRole`/`getByLabel`/`getByText` locators, auto-waiting
     assertions, independent tests with fixtures/`beforeEach` reset, a small
     Page Object per page, `baseURL` in config, `trace: 'on-first-retry'` +
     `screenshot: 'only-on-failure'`, cover happy path AND edge cases,
     assert on user-visible outcomes only.
   - **Don't:** `waitForTimeout`/sleeps, brittle CSS/XPath/`nth-child`
     selectors, hardcoded drifting data, third-party domains, multiple
     unrelated assertions per test, leftover `console.log`/`.only`/`.skip`,
     committed secrets, order-dependent tests.
5. Run and debug with the Playwright CLI: `npx playwright test`,
   `--ui`/`--debug` for failures, `--trace on` + `npx playwright show-trace`
   for flaky ones, `npx playwright show-report` for the HTML report. Also
   run `npm test` (unit) and `npm run build`. Capture full output.
6. Do a content quality pass on `docs/requirements.md`, `docs/architecture.md`,
   `docs/design-review.md`, `docs/impl-plan.md` for broken links, missing
   sections, and staleness vs. the final code.
7. Report a pass/fail summary with raw test output (and the report path)
   attached — this becomes the PR's "Test Evidence" section.
