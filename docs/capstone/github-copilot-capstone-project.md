# GitHub Copilot Capstone Project

**Agentic SDLC Use Case:** Automated Documentation Sync
**Team Exercise** | GitHub Copilot Agent Mode (Copilot Chat / Copilot Coding Agent)

## Project Overview

Build an Agentic SDLC pipeline from scratch using GitHub Copilot's capabilities. The entire SDLC must be driven through Copilot **Agent Mode, Chat, Custom Instructions, Prompt Files, and Extensions** as needed.

You will practice the full delivery lifecycle — requirements to a production-ready PR — with Copilot as your AI pair programmer at every step.

---

### Step 1: Requirements
Use Copilot Chat to collaboratively define functional and non-functional requirements.
- Read a new User Story from JIRA/Confluence/Word doc.
- Let Copilot ask clarifying questions; respond to them.
- Capture final requirements in `requirements.md` and commit.

### Step 2: Architecture
Use Copilot Chat to design the high-level system architecture.
- Ask Copilot for an architecture recommendation based on `requirements.md`.
- Document the proposed architecture in `architecture.md`.
- Identify key components and their responsibilities.

### Step 3: Design Review
Use Copilot Chat to run a structured design review before writing code. Treat Copilot as a senior reviewer.
- Share `architecture.md` with Copilot and ask it to identify risks and gaps.
- Document findings and agreed decisions in `design-review.md`.
- Update `architecture.md` if issues are found.

### Step 4: Implementation Planning
Use Copilot Chat to break the approved architecture into a prioritized, dependency-ordered task list.
- Ask Copilot to generate a task breakdown from `architecture.md`.
- Document the plan in `impl-plan.md`, ordered by dependency.
- Identify tasks blocked on other tasks.

### Step 5: Implementation
Use Copilot Agent Mode to implement the changes, approved by the human in the loop.
Copilot features to use in this step:
- **Agent Mode** — autonomous multi-file edits in VS Code or the Copilot coding agent on GitHub.com.
- **Custom Instructions** — `.github/copilot-instructions.md` for persistent project guidance.
- **Prompt Files** — reusable `.prompt.md` workflows for repeated tasks.
- **Copilot Extensions / MCP servers** — connect Jira, Confluence, and other tools for live context.
- **Copilot Workspace** — plan-to-code sessions scoped to an issue.

### Step 6: Review
Use Copilot Chat / Copilot Code Review for a structured self-review before opening the PR. Copilot acts as a peer reviewer.

| Review Area | Review Question |
|---|---|
| Correctness | Does each component behave as specified in `requirements.md`? |
| Security | Are secrets excluded from output? Is user input validated? |
| Error Handling | Are API failures, missing files, and empty repos handled gracefully? |
| Test Coverage | Do tests cover the happy path AND 'Not Found'/missing-field edge cases? |
| Code Clarity | Are function names self-explanatory? Is logic clear without comments? |
| DRY Principle | Is there duplicated logic Copilot can refactor into a shared function? |
| Dependency Safety | Does Copilot flag any known-vulnerable package versions? |

### Step 7: Verify
Use Copilot to generate and run a comprehensive verification suite.
- Unit + integration tests for the code.
- Content quality check for the final output document.

### Step 8: PR Using Agentic SDLC
Use the GitHub Copilot coding agent to create the Pull Request — PR description, changelog entry, and review checklist — closing the agentic SDLC loop.

Required PR description sections:
- **Summary** — 2-3 sentence overview of what was built and why.
- **Changes Made** — bulleted list of files added/modified and why.
- **Test Evidence** — test run output or link to CI results.
- **Known Limitations** — anything marked 'Not Found' or out of scope.
- **Reviewer Checklist** — tick-list the reviewer completes before approving.
