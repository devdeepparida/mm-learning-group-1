---
mode: agent
description: Step 6 - review the implementation against docs/requirements.md
---
Review the diff/implementation in `app/` against `docs/requirements.md`.
Evaluate each area, do not skip any even if "no issue":

| Review Area | Review Question |
|---|---|
| Correctness | Does each component behave as specified in requirements.md? |
| Security | Are secrets excluded from output? Is user input validated? |
| Error Handling | Are API failures, missing files, and empty repos handled gracefully? |
| Test Coverage | Do tests cover the happy path AND 'Not Found'/missing-field edge cases? |
| Code Clarity | Are function names self-explanatory? Is logic clear without comments? |
| DRY Principle | Is there duplicated logic that can be refactored into a shared function? |
| Dependency Safety | Any known-vulnerable package versions (check `app/package.json`)? |

Report findings ranked by severity. Apply fixable ones with approval;
otherwise list as open findings for the PR's "Known Limitations".
