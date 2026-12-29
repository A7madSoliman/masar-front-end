# Engineering constitution

These rules apply to every MASAR frontend task.

## Engineering standards

- Keep code readable, maintainable and testable. Separate concerns and introduce abstractions only when current requirements justify them.
- Keep modules focused (~150–400 lines), maintain strictly acyclic imports across layers and features, avoid speculative bloat, and guard client data fetches with `AbortController`, request staleness checks and server-driven pagination.
- Prefer native platform and framework capabilities. Avoid speculative dependencies and premature optimization.
- Address accessibility, responsiveness, performance, security and testing throughout development. Choose checks that exercise the behavior and risks of each change.
- Verify framework APIs, conventions and deprecations against documentation matching the installed version.

## Decisions and evidence

- Inspect the relevant code and configuration before describing current behavior. Flag discrepancies with approved direction.
- Obtain approval before making material product or design changes. Surface unresolved business rules instead of assuming an answer.
- Use **Implemented** for verified current behavior, **Approved** for accepted direction, **Proposed** for a recommendation awaiting approval and **Open** for an unanswered question. Approval alone does not establish implementation.
- Report actual work and validation results. Identify failed, skipped or blocked checks and explain any limitations.

## Repository content

- Write documentation, code, tasks, reports and commits in English. Preserve official names and localized product content.
- Keep project-authored governance independent of particular coding assistants and implementation tools.
- Consult the [context guide](../AGENTS.md) to find the owning document. Record durable decisions in that document, link to it from other documents and update it when a decision changes.
- Keep confidential information and private design references out of public repository content and review material.
