# MASAR

A multilingual premium mobility platform for individuals and corporate clients, built with Next.js and TypeScript.

This repository contains the frontend foundation with localized Arabic (`/ar`, default RTL), English (`/en`, LTR) and French (`/fr`, LTR) routes plus a minimal language switcher. Mobility features and backend integration are planned.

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

- `pnpm peers check` passes (`0` issues): `eslint@9.39.5` is pinned because `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2` and `eslint-plugin-react@7.37.5` (bundled by `eslint-config-next@16.5.1`) still declare peer support only through ESLint 9. ESLint 9 is marked upstream-deprecated; revisit upgrading to ESLint 10 once those plugins declare ESLint 10 compatibility.
- `jsdom@29.1.1` is pinned because `jsdom@30+` requires Node.js `>=24.15.0` while the project targets `node: "24.x"`.
- `vite@8.4.2` is pinned as an eligible release outside pnpm's default supply-chain release-age window.
- Continuous integration in [the CI workflow](.github/workflows/ci.yml) runs frozen installs, peer checks, formatting, linting, type checking, Vitest, production build + Playwright E2E and `pnpm audit` on pull requests and pushes to `main`.

## Contributing

Start with [AGENTS.md](AGENTS.md) for engineering rules, task-specific documentation and the review workflow.
