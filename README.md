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

## Environment variables & production deployment

Copy `.env.example` to `.env.local` for local overrides. Because `NEXT_PUBLIC_*` values and Next.js `rewrites()` are evaluated at build time, changing any variable in Vercel requires a fresh rebuild.

| Variable                                | Scope       | Production (Vercel)                    | Purpose                                                                                                                                       |
| --------------------------------------- | ----------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`              | Client      | `/`                                    | Same-origin relative API base path in production; leave unset locally to default to `http://localhost:4000`.                                  |
| `BACKEND_INTERNAL_URL`                  | Server-only | `https://masar-back-end.vercel.app`    | Bare `http(s)` origin used by `next.config.ts` `rewrites()` to proxy `/api/:path*`, `/health`, and `/ready` first-party (no path/query/hash). |
| `NEXT_PUBLIC_SITE_URL`                  | Client/SSR  | `https://<your-vercel-app>.vercel.app` | Canonical origin for `metadataBase`, `sitemap.xml`, `robots.txt`, and OpenGraph tags. Safely falls back to `http://localhost:3000`.           |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID`          | Client      | `<id>.apps.googleusercontent.com`      | Google OAuth 2.0 Web Client ID for Google Identity Services. When unset, degrades gracefully with zero third-party script requests.           |
| `NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION` | Client      | _(unset or `false`)_                   | Shows interactive sandbox outcome controls when `"true"`. Defaults to `true` in dev/test and `false` in production (matching backend).        |
| `NEXT_PUBLIC_SHOW_DEMO_ACCOUNT`         | Client      | `"true"` _(optional)_                  | Enables the collapsible portfolio demo quick-fill card on `/login` when paired with `NEXT_PUBLIC_DEMO_EMAIL` and `NEXT_PUBLIC_DEMO_PASSWORD`. |
| `NEXT_PUBLIC_DEMO_EMAIL`                | Client      | `demo@masar.test` _(optional)_         | Public demo email displayed in the `/login` quick-fill card (leave unset locally/CI).                                                         |
| `NEXT_PUBLIC_DEMO_PASSWORD`             | Client      | _(set in Vercel env)_                  | Public demo password injected into the `/login` quick-fill card at build time (never hardcoded in Git).                                       |

### Live Portfolio Demo

- **Live Deployment:** `https://masar-front-end.vercel.app`
- **Public Demo Email:** `demo@masar.test` (`Nile Horizon Group` · Corporate Admin, Single Identity with both `/account` personal bookings/receipts and `/dashboard` corporate overview, trips, derived statements, and member roster)
- **Quick-Fill Card:** When `NEXT_PUBLIC_SHOW_DEMO_ACCOUNT="true"` and both `NEXT_PUBLIC_DEMO_EMAIL` / `NEXT_PUBLIC_DEMO_PASSWORD` are configured in Vercel, a subtle collapsible quick-fill card appears on `/login` to populate the form with one click (never auto-submitting). Destructive mutations (password/profile edits, password reset, and external corporate invites) are guarded server-side via `PROTECTED_DEMO_EMAILS`.

### Same-origin proxy (`Vercel -> Backend`) & Google Sign-In setup

1. In **Vercel**, set `NEXT_PUBLIC_API_BASE_URL=/` and `BACKEND_INTERNAL_URL=https://masar-back-end.vercel.app` so `masar_session` (`HttpOnly; SameSite=Lax; Secure`) works first-party across frontend and backend deployments without a custom domain.
2. In **Google Cloud Console** → _APIs & Services_ → _Credentials_ → your OAuth 2.0 Web Client ID, add every frontend origin (`https://<your-vercel-app>.vercel.app` and `http://localhost:3000` for local testing) under **Authorized JavaScript origins**, then set the exact same client ID on both `masar-front-end` (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`) and `masar-back-end` (`GOOGLE_CLIENT_ID`).

## Dependency compatibility and CI

- ESLint 10 uses three pinned replacement plugins scoped to the Next.js preset. See [lint compatibility](docs/ARCHITECTURE.md#implemented-foundation) before updating the preset.
- `jsdom@29.1.1` is pinned because `jsdom@30+` requires Node.js `>=24.15.0` while the project targets `node: "24.x"`.
- `vite@8.4.2` is pinned as an eligible release outside pnpm's default supply-chain release-age window.
- Continuous integration in [the CI workflow](.github/workflows/ci.yml) runs frozen installs, peer checks, formatting, linting, type checking, Vitest, production build + Playwright E2E and `pnpm audit` on pull requests and pushes to `main`.

## Contributing

Start with [AGENTS.md](AGENTS.md) for engineering rules, task-specific documentation and the review workflow.
