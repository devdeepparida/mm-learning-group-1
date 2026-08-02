# mm-learning-group-1 — Agentic SDLC (Claude)

This repo is driven end-to-end by Claude Code: Agents, Skills, and this file's
instructions. It implements the 8-step Agentic SDLC flow documented in
[docs/capstone/claude-capstone-project.md](../docs/capstone/claude-capstone-project.md).

## Source of Truth
- **User Stories:** Confluence space — https://devdeep33.atlassian.net/wiki/spaces/mmlearning/overview
- **Jira Project:** CRA — "CareQueueApp" (same Atlassian site)
- Read the story from Confluence/Jira before starting Step 1. If the MCP
  Atlassian connector isn't available, ask the user to paste the story text.

## App
- `app/` — the React (Vite) application. All implementation work in Step 5
  happens here unless a story says otherwise.

## Pipeline (run in order, one phase at a time)

| Phase | Agent | Output |
|---|---|---|
| 1. Requirements | `ba-assistant` | `docs/requirements.md` |
| 2. Architecture | `architect-assistant` | `docs/architecture.md` |
| 3. Design Review | `architect-assistant` (reviewer mode) | `docs/design-review.md` |
| 4. Implementation Planning | `pm-assistant` | `docs/impl-plan.md` |
| 5. Implementation | `dev-assistant` | code in `app/` |
| 6. Review | `reviewer-assistant` | review notes / inline fixes |
| 7. Verify | `qa-assistant` | test run output |
| 8. PR | `dev-assistant` (agent mode) | Pull Request |

Invoke a phase's agent with the Agent tool using the matching subagent type
under `.claude/agents/`. Each phase must finish, be shown to the user, and get
explicit approval before the next phase starts (human-in-the-loop gate).

## Journal Rule
Every phase writes to `docs/journal/ai-journal.md` (entry) and
`docs/journal/index.md` (index row) per the format in that folder — silently,
without asking the user. This applies to every agent in this repo.

## Jira Status Sync
The Jira issue being worked (e.g. `CRA-###`) must track pipeline progress
through its board's `To Do → In Progress → In Review → Done` states. Use
`mcp__claude_ai_Atlassian_Rovo__getTransitionsForJiraIssue` to look up the
exact transition ID each time (workflow transition IDs are not stable across
issues/projects — never hardcode one), then
`mcp__claude_ai_Atlassian_Rovo__transitionJiraIssue` to apply it:

| When | Transition | Who does it |
|---|---|---|
| Step 1 kicks off (story picked up) | `To Do` → `In Progress` | `ba-assistant` |
| Step 8 PR is opened | `In Progress` → `In Review` | `dev-assistant` |
| The PR merges to `main` | `In Review` → `Done` | Whoever performs the merge (`dev-assistant` if it does the merge itself, otherwise the orchestrator once the human confirms the merge happened) |

If the Atlassian MCP tools aren't loaded/available (call `ToolSearch` for
`"atlassian jira"` first) or the transition fails (e.g. no matching status
on that project's board), don't block the phase on it — note the skipped
transition in that phase's journal entry and move on; a human can update
Jira manually.

## Storage
| Artifact | Location |
|---|---|
| Requirements | `docs/requirements.md` |
| Architecture | `docs/architecture.md` + Confluence (`mmlearning` space, page `Architecture — <Jira key>`) |
| Design Review | `docs/design-review.md` + Confluence (`mmlearning` space, page `Design Review — <Jira key>`) |
| Implementation Plan | `docs/impl-plan.md` |
| Source Code | `app/` |
| Tests | `app/src/**/*.test.jsx` |
| AI Journal | `docs/journal/` |

Architecture and Design Review are mirrored to Confluence by
`architect-assistant` per its "Confluence Publishing" instructions — the
local `docs/*.md` file is always the source of truth; Confluence is a
read-friendly copy for stakeholders.
