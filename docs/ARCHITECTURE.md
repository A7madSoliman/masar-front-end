# Frontend architecture

## Implemented foundation

- The frontend uses Next.js App Router, React, strict TypeScript, pnpm and Tailwind CSS through PostCSS. See the [manifest](../package.json) for direct versions and the [README](../README.md) for setup.
- Routes, layouts and global styles live in `src/app`. The root layout sets Arabic and right-to-left direction. Tailwind scans `src` for utilities.
- The `@/*` alias maps to `src/*`. TypeScript 6 supplies the compiler API used by the current lint tooling.

## Approved development conventions

Use Server Components by default. Keep routing and layout composition in `src/app`. Introduce feature directories progressively as functionality warrants them.

Pin direct dependencies and commit [pnpm-lock.yaml](../pnpm-lock.yaml) with dependency changes.

## Approved additions

The following choices are planned. Introduce each when its use case arises.

| Concern              | Direction                                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| UI components        | Adopt shadcn/ui components selectively.                                                                                     |
| Internationalization | Use next-intl for the [language experience](PRODUCT.md).                                                                    |
| Server state         | Use TanStack Query for server state management.                                                                             |
| Forms and validation | Use React Hook Form and Zod.                                                                                                |
| HTTP mocks           | Use MSW to simulate API responses during frontend development.                                                              |
| Animation            | Use CSS for simple animations and Motion for complex interactions.                                                          |
| Testing              | Use Vitest for unit tests, React Testing Library for component behavior and Playwright for end-to-end flows as appropriate. |

## Approved service boundary

Develop the frontend first. The future backend will use Node.js, Express and PostgreSQL in a separate repository. The frontend will communicate with it over REST. Define API contracts when the relevant work begins.
