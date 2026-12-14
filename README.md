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
| `pnpm lint`         | Run the Next.js Core Web Vitals and TypeScript presets with zero warnings allowed |
| `pnpm typecheck`    | Generate Next.js route types and check TypeScript                                 |
| `pnpm format`       | Format project files with Prettier                                                |
| `pnpm format:check` | Verify formatting without editing files                                           |
| `pnpm build`        | Build for production                                                              |
| `pnpm start`        | Serve the production build                                                        |
| `pnpm audit`        | Check dependencies for known vulnerabilities                                      |

## ESLint peer warnings

Run `pnpm peers check` to inspect dependency compatibility. With the current lockfile, it exits with code 1 because `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2` and `eslint-plugin-react@7.37.5` declare support only through ESLint 9.

[Next.js supports ESLint 10](https://nextjs.org/docs/app/api-reference/config/eslint), and `pnpm lint` passes with ESLint 10.17.0. Strict peer dependency checks can still block installation. Recheck the warnings when upgrading the Next.js ESLint preset or its plugins.

## Contributing

Start with [AGENTS.md](AGENTS.md) for engineering rules, task-specific documentation and the review workflow.
