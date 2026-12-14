# MASAR frontend

Start with the [engineering constitution](docs/CONSTITUTION.md). Read the [workflow](docs/WORKFLOW.md) before implementation, review or Git operations.

Load additional context by task.

- [README](README.md) covers current status, setup, commands and troubleshooting.
- [Product](docs/PRODUCT.md) defines audiences, scope, design direction and language requirements.
- [Architecture](docs/ARCHITECTURE.md) distinguishes the installed stack from approved technical choices and defines application boundaries.
- [Roadmap](docs/ROADMAP.md) records milestone order and progress.

Before changing Next.js code, read the relevant App Router guide in `node_modules/next/dist/docs/`. Check for deprecated APIs and changes to routing or file conventions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
