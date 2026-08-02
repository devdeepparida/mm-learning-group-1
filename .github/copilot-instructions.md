# mm-learning-group-1 — Agentic SDLC (GitHub Copilot)

This repo is driven end-to-end by GitHub Copilot: Agent Mode, Chat, and this
file's instructions. It implements the 8-step Agentic SDLC flow documented in
[docs/capstone/github-copilot-capstone-project.md](../docs/capstone/github-copilot-capstone-project.md).

## Source of Truth
- **User Stories:** Confluence space — https://devdeep33.atlassian.net/wiki/spaces/mmlearning/overview
- **Jira Project:** CRA — "CareQueueApp" (same Atlassian site)
- Read the story from Confluence/Jira before Step 1. If no MCP/extension
  connects to Atlassian, ask the user to paste the story text.

## App
- `app/` — the React (Vite) application. All Step 5 implementation happens
  here unless a story says otherwise.

## Pipeline (one phase at a time, human approval between each)

| Phase | Prompt file | Output |
|---|---|---|
| 1. Requirements | `.github/prompts/01-requirements.prompt.md` | `docs/requirements.md` |
| 2. Architecture | `.github/prompts/02-architecture.prompt.md` | `docs/architecture.md` |
| 3. Design Review | `.github/prompts/03-design-review.prompt.md` | `docs/design-review.md` |
| 4. Implementation Planning | `.github/prompts/04-impl-plan.prompt.md` | `docs/impl-plan.md` |
| 5. Implementation | `.github/prompts/05-implement.prompt.md` | code in `app/` |
| 6. Review | `.github/prompts/06-review.prompt.md` | review notes |
| 7. Verify | `.github/prompts/07-verify.prompt.md` | test run output |
| 8. PR | `.github/prompts/08-pr.prompt.md` | Pull Request |

## Rules for Copilot in this repo
- Do not skip ahead to implementation before `docs/requirements.md` and
  `docs/architecture.md` exist and are approved.
- Follow existing code style in `app/src`; no unrequested refactors.
- Every phase's output is a file under `docs/` (or code under `app/`) —
  never leave the result only in chat.
- Flag anything not covered by the story as `Not Found` instead of guessing.
