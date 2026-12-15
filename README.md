# MASAR

A multilingual premium mobility platform for individuals and corporate clients, built with Next.js and TypeScript.

This repository contains the multilingual MASAR marketing website and frontend design foundation across Arabic (`/ar`, default RTL), English (`/en`, LTR) and French (`/fr`, LTR) routes — delivering the visually approved Homepage and shared Navbar/Footer layout (**MASAR-007A**, completed), the About page (**MASAR-007B-01**, awaiting visual approval), the Services page (**MASAR-007B-02**, visually approved), the Corporate page (**MASAR-007B-03**, visually approved), the Experience page (**MASAR-007B-04**, visually approved), and the Contact page (**MASAR-007B-05**, visually approved), alongside provisional secondary routes for Terms and Privacy (scheduled for visual fidelity completion in **MASAR-007B**), and next-milestone preview pages for `/booking` and `/login`. It is supported by Tailwind CSS v4 design tokens, `next/font` typography, `motion` reveal choreography with `<noscript>` fallback, and local imagery in `public/images/marketing/`. During `pnpm dev`, a development-only verification specimen is available at `/ar/design-system` (returning HTTP 404 in production). The full booking engine, authentication, corporate dashboard and backend integration are planned for upcoming milestones.

## Local development

Use Node.js 24.x and pnpm 11.23.0. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

## Commands

| Command             | Purpose                                                                           |
| ------------------- | --------------------------------------------------------------------------------- |
| `pnpm dev`          | Start the development server                                                      |
| `pnpm peers check`  | Verify dependency peer compatibility                                              |
| `pnpm lint`         | Run the Next.js Core Web Vitals and TypeScript presets with zero warnings allowed |
| `pnpm typecheck`    | Generate Next.js route types and check TypeScript                                 |
| `pnpm test`         | Run Vitest unit and component tests once                                          |
| `pnpm test:watch`   | Run Vitest in interactive watch mode                                              |
| `pnpm test:e2e`     | Run Playwright E2E tests against `next start` (run `pnpm build` first)            |
| `pnpm format`       | Format project files with Prettier                                                |
| `pnpm format:check` | Verify formatting without editing files                                           |
| `pnpm build`        | Build for production                                                              |
| `pnpm start`        | Serve the production build                                                        |
| `pnpm audit`        | Check dependencies for known vulnerabilities                                      |

For local end-to-end testing, install Chromium once and build before running Playwright:

```sh
pnpm exec playwright install chromium
pnpm build
pnpm test:e2e
```

## Dependency compatibility and CI

- ESLint 10 uses three pinned replacement plugins scoped to the Next.js preset. See [lint compatibility](docs/ARCHITECTURE.md#implemented-foundation) before updating the preset.
- `jsdom@29.1.1` is pinned because `jsdom@30+` requires Node.js `>=24.15.0` while the project targets `node: "24.x"`.
- `vite@8.4.2` is pinned as an eligible release outside pnpm's default supply-chain release-age window.
- Continuous integration in [the CI workflow](.github/workflows/ci.yml) runs frozen installs, peer checks, formatting, linting, type checking, Vitest, production build + Playwright E2E and `pnpm audit` on pull requests and pushes to `main`.

## Contributing

Start with [AGENTS.md](AGENTS.md) for engineering rules, task-specific documentation and the review workflow.
