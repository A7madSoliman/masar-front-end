# MASAR

A multilingual premium mobility platform for individuals and corporate clients, built with Next.js and TypeScript.

This repository contains the multilingual MASAR marketing website and frontend design foundation across Arabic (`/ar`, default RTL), English (`/en`, LTR) and French (`/fr`, LTR) routes — delivering the completed **MASAR-007A** Homepage and shared Navbar/Footer layout and the completed **MASAR-007B** marketing and legal pages: About (**MASAR-007B-01**), Services (**MASAR-007B-02**), Corporate (**MASAR-007B-03**), Experience (**MASAR-007B-04**), Contact (**MASAR-007B-05**), and Terms and Privacy drafts (**MASAR-007B-06**, visually approved, pending production legal approval before launch), together with homepage booking form privacy hardening (**MASAR-007B-07**) and the simulated end-to-end [booking journey](docs/BOOKING.md) at `/booking`, simulated standalone registration at `/signup`, simulated standalone sign-in at `/login`, simulated 4-step password recovery at `/forgot-password`, the role-aware corporate workspace at `/dashboard` (**MASAR-010A**) with corporate trips and slide-over trip detail at `/dashboard/trips` (**MASAR-010B**), prepaid corporate expenses and statement detail at `/dashboard/expenses` (**MASAR-010C**), admin-gated corporate members and invitations at `/dashboard/members` (**MASAR-010D**), and the standalone personal account at `/account` (**MASAR-011A**) with My bookings, individual prepaid receipts and printable receipt sheets at `/account/bookings`, plus Profile & Account Security at `/account/profile` (**MASAR-011B**). It is supported by Tailwind CSS v4 design tokens, `next/font` typography, `motion` reveal choreography with `<noscript>` fallback, and local imagery in `public/images/marketing/`. During `pnpm dev`, a development-only verification specimen is available at `/ar/design-system` (returning HTTP 404 in production). The current development milestone is **MASAR-012** Quality and Optimization — cross-app accessibility and print contrast fixes, trimmed account page payloads, baseline security headers, `robots.txt`, auth `noindex` and localized/global error boundaries are implemented and awaiting human approval.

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
