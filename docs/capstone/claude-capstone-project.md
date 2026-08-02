# Claude Capstone Project

**Agentic SDLC Use Case:** Automated Documentation Sync
**Team Exercise** | Claude Agent Mode (Claude Code CLI / Chat)

## Project Overview

Build an Agentic SDLC pipeline from scratch using Claude's capabilities. The entire SDLC must be driven through Claude **Agents, Prompts, Instructions, Skills, and Hooks** as needed.

You will practice the full delivery lifecycle — requirements to a production-ready PR — with Claude as your AI pair programmer at every step.

---

### Step 1: Requirements
Use Claude Chat/CLI to collaboratively define functional and non-functional requirements.
- Read a new User Story from JIRA/Confluence/Word doc.
- Let Claude ask clarifying questions; respond to them.
- Capture final requirements in `requirements.md` and commit.

### Step 2: Architecture
Use Claude Chat/CLI to design the high-level system architecture.
- Ask Claude for an architecture recommendation based on `requirements.md`.
- Document the proposed architecture in `architecture.md`.
- Identify key components and their responsibilities.

### Step 3: Design Review
Use Claude Chat/CLI to run a structured design review before writing code. Treat Claude as a senior reviewer.
- Share `architecture.md` with Claude and ask it to identify risks and gaps.
- Document findings and agreed decisions in `design-review.md`.
- Update `architecture.md` if issues are found.

### Step 4: Implementation Planning
Use Claude Chat/CLI to break the approved architecture into a prioritized, dependency-ordered task list.
- Ask Claude to generate a task breakdown from `architecture.md`.
- Document the plan in `impl-plan.md`, ordered by dependency.
- Identify tasks blocked on other tasks.

### Step 5: Implementation
Use Claude Chat/CLI to implement the changes, approved by the human in the loop.
Claude features to use in this step:
- **Agents / Subagents** — specialized personas (e.g., Dev Assistant) for scoped implementation work.
- **Skills** — reusable, packaged workflows invoked with `/skill-name`.
- **Hooks** — automated actions on events (e.g., journal writes, pre-commit checks).
- **CLAUDE.md** — persistent project instructions guiding every step.
- **MCP integrations** — Jira, GitHub, Confluence for live context and traceability.

### Step 6: Review
Use Claude Chat/CLI for a structured self-review before opening the PR. Claude acts as a peer reviewer.

| Review Area | Review Question |
|---|---|
| Correctness | Does each component behave as specified in `requirements.md`? |
| Security | Are secrets excluded from output? Is user input validated? |
| Error Handling | Are API failures, missing files, and empty repos handled gracefully? |
| Test Coverage | Do tests cover the happy path AND 'Not Found'/missing-field edge cases? |
| Code Clarity | Are function names self-explanatory? Is logic clear without comments? |
| DRY Principle | Is there duplicated logic Claude can refactor into a shared function? |
| Dependency Safety | Does Claude flag any known-vulnerable package versions? |

### Step 7: Verify
Use Claude to generate and run a comprehensive verification suite.
- Unit + integration tests for the code.
- Content quality check for the final output document.

### Step 8: PR Using Agentic SDLC
Use Claude Agent Mode to create the Pull Request — PR description, changelog entry, and review checklist — closing the agentic SDLC loop.

Required PR description sections:
- **Summary** — 2-3 sentence overview of what was built and why.
- **Changes Made** — bulleted list of files added/modified and why.
- **Test Evidence** — test run output or link to CI results.
- **Known Limitations** — anything marked 'Not Found' or out of scope.
- **Reviewer Checklist** — tick-list the reviewer completes before approving.
