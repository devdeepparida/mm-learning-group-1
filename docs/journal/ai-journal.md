# AI Journal

---
## Entry #1
**Timestamp:** 2026-08-02T07:15:00
**Phase:** N/A — Capstone Documentation
**Assistant:** Claude Code
**Action Type:** OUTPUT
**Status:** COMPLETED

### What happened
Created parallel capstone project guide documents for Claude and GitHub Copilot, mirroring the 8-step Agentic SDLC exercise structure with tool-specific features called out per step.

### Input
User-provided "Claude Capstone Project" template text (Steps 1-8: Requirements, Architecture, Design Review, Implementation Planning, Implementation, Review, Verify, PR).

### Output
Two markdown guides created under `docs/capstone/`.

### Artifacts
- docs/capstone/claude-capstone-project.md
- docs/capstone/github-copilot-capstone-project.md
---

---
## Entry #2
**Timestamp:** 2026-08-02T07:40:00
**Phase:** N/A — Repo Scaffolding
**Assistant:** Claude Code
**Action Type:** OUTPUT
**Status:** COMPLETED

### What happened
Scaffolded a basic React (Vite) app in `app/`, then set up the Agentic SDLC
flow for both Claude (`.claude/CLAUDE.md`, agents, skill) and GitHub Copilot
(`.github/copilot-instructions.md`, prompt files, PR/issue templates),
wired to the mmlearning Confluence/Jira space as the requirements source.

### Input
User request to add a basic React app and mirror the agentic SDLC flow into
`.claude` and `.github`, referencing
https://devdeep33.atlassian.net/wiki/spaces/mmlearning/overview.

### Output
React app scaffold; `.claude/` agents (ba, architect, pm, dev, reviewer, qa)
and `agentic-sdlc` skill; `.github/` copilot-instructions.md, 8 prompt files,
PR template, user-story issue template.

### Artifacts
- app/ (Vite React app)
- .claude/CLAUDE.md, .claude/agents/*.md, .claude/skills/agentic-sdlc/SKILL.md
- .github/copilot-instructions.md, .github/prompts/*.prompt.md
- .github/PULL_REQUEST_TEMPLATE.md, .github/ISSUE_TEMPLATE/user_story.md
---
