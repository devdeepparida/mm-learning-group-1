---
mode: agent
description: Step 7 - explore with Playwright, scaffold e2e tests, run the full verification suite
---
1. Generate/complete unit and integration tests in `app/src` covering the
   happy path and edge cases (missing/empty/"Not Found" states) from
   `docs/requirements.md`.
2. Start the app (`cd app && npm run dev`) and explore it with the Playwright
   MCP browser tools (or `npx playwright codegen <url>` if no MCP browser is
   connected) — walk every flow implied by `docs/requirements.md` before
   writing any script.
3. Scaffold production-ready specs under `app/tests/e2e/<feature>.spec.ts`,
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
4. Run `cd app && npm test`, `npx playwright test`, and `npm run build`;
   capture full output.
5. Do a content quality pass on `docs/requirements.md`, `docs/architecture.md`,
   `docs/design-review.md`, `docs/impl-plan.md` for broken links, missing
   sections, and staleness vs. the final code.
6. Report a pass/fail summary with raw test output attached — this becomes
   the PR's "Test Evidence" section.
