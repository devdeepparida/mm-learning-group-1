---
mode: agent
description: Step 1 - turn a User Story into docs/requirements.md
---
Read the User Story from Confluence/Jira using the connected Atlassian MCP
tools if available: `getPagesInConfluenceSpace`/`getConfluencePage`/
`searchConfluenceUsingCql` against
https://devdeep33.atlassian.net/wiki/spaces/mmlearning/overview, or
`searchJiraIssuesUsingJql`/`getJiraIssue` on the `CRA` ("CareQueueApp")
project. If
those tools aren't connected, ask the user to paste the story text instead.
Ask clarifying questions about scope, edge cases, and
non-functional needs, and wait for answers. Then write `docs/requirements.md`
with: story summary, numbered functional requirements, non-functional
requirements, an "Out of scope" section (mark unclarified items `Not Found`),
and Given/When/Then acceptance criteria.
