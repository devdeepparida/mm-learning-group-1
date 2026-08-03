---
name: agentic-sdlc
description: Run one step of this repo's 8-step Agentic SDLC flow (requirements, architecture, design-review, impl-plan, implementation, review, verify, pr) using the matching subagent, with a human-approval gate before moving to the next step.
---

# Agentic SDLC — Step Runner

Usage: `/agentic-sdlc <step>` where `<step>` is one of:
`requirements | architecture | design-review | impl-plan | implement | review | verify | pr`

## Steps → Agent → Output

| Step | Agent | Output |
|---|---|---|
| requirements | ba-assistant | `docs/requirements.md` |
| architecture | architect-assistant | `docs/architecture.md` |
| design-review | architect-assistant | `docs/design-review.md` |
| impl-plan | pm-assistant | `docs/impl-plan.md` |
| implement | dev-assistant | code in `app/` |
| review | reviewer-assistant | review findings |
| verify | qa-assistant | test run output |
| pr | dev-assistant | Pull Request |

## Instructions
1. Confirm the prerequisite output for this step already exists (e.g.
   `architecture` step needs `docs/requirements.md`). If missing, tell the
   user which earlier step to run first instead of guessing.
2. Dispatch to the matching agent via the Agent tool.
3. Show the resulting file/diff to the user and stop — do not auto-advance
   to the next step. Wait for explicit approval.
4. Only after approval, suggest the next step name.

## Jira Status Sync
The linked Jira issue must move with the pipeline: `To Do` → `In Progress`
at `requirements` kickoff, `In Progress` → `In Review` when `pr` opens the
PR, and `In Review` → `Done` once that PR merges. See `.claude/CLAUDE.md`'s
Jira Status Sync section for the transition mechanics — `ba-assistant` and
`dev-assistant` handle their respective transitions automatically; if you
(the orchestrator) are the one who performs the merge rather than
`dev-assistant`, apply the `Done` transition yourself the same way.
