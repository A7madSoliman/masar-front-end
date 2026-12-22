# Frontend architecture

## Implemented foundation

- The frontend uses Next.js App Router, React, strict TypeScript, pnpm, Tailwind CSS through PostCSS and `next-intl` for internationalization. See the [manifest](../package.json) for direct versions and the [README](../README.md) for setup.
- Routes, layouts, localized error fallback and global styles live in `src/app/[locale]/` and `src/app/globals.css`. The `[locale]` root layout owns the HTML document, and the `(public)` and `(workspace)` route groups split site chrome from the corporate workspace without changing URLs. The dynamic `[locale]` root layout sets `lang` and `dir` (`rtl` for Arabic, `ltr` for English and French). Tailwind scans `src` for utilities.
- Request routing and locale persistence run through [src/proxy.ts](../src/proxy.ts), `src/lib/i18n/`, `messages/{ar,en,fr}.json` and [the language switcher](../src/components/layout/language-switcher.tsx).
- The `@/*` alias maps to `src/*`. TypeScript 6 supplies the compiler API used by the current lint tooling.
- [next.config.ts](../next.config.ts) wraps the config with `createNextIntlPlugin("./src/lib/i18n/request.ts")`, disables `poweredByHeader` and enables stable `typedRoutes`.
- [tsconfig.json](../tsconfig.json) enables `strict`, `noUncheckedIndexedAccess` and `noFallthroughCasesInSwitch`.
- [eslint.config.mjs](../eslint.config.mjs) enforces `@typescript-eslint/consistent-type-imports` (`type-imports` with `separate-type-imports` style) for TypeScript files alongside the Next.js Core Web Vitals, TypeScript and Prettier presets. The [workspace overrides](../pnpm-workspace.yaml) replace only the Next preset’s incompatible React, import and accessibility plugins with ESLint 10 forks. Keep the original rule namespaces and verify enabled rules, options and diagnostics before updating. Remove each override when its upstream plugin supports ESLint 10.
- Testing uses Vitest, React Testing Library (`jsdom`) and Playwright (`e2e/`). GitHub Actions CI is configured in [the CI workflow](../.github/workflows/ci.yml).
- Pin direct dependencies and commit [pnpm-lock.yaml](../pnpm-lock.yaml) with dependency changes.

## Approved application structure

Organize `src` across four practical layers. Create directories only when real functionality requires them; do not create empty placeholder directories.

```text
messages/           # Implemented — locale translation catalogs (ar.json, en.json, fr.json)
src/
├── app/            # Implemented — App Router routes ([locale]), icon.svg, layouts, not-found and global styles
├── features/       # Implemented — product domains (marketing, booking, simulated authentication and the corporate dashboard)
├── components/     # Implemented — cross-feature UI primitives (ui/) and structural chrome (layout/)
├── lib/            # Implemented — domain-agnostic helpers (fonts.ts, utils.ts) and i18n infrastructure (i18n/)
└── proxy.ts        # Implemented — Next.js 16 request proxy for locale routing and cookie persistence
```

- **Feature modules (`src/features/<feature>/`)**: Colocate domain-specific `components/`, `hooks/`, `api/`, `schemas/`, `types/` and `utils/` as needed. Use an explicit, narrow `index.ts` when external callers need a public boundary; avoid wide `export *` barrel files.
- **Shared UI (`src/components/`)**: Place domain-agnostic design primitives (such as selective shadcn/ui components under `ui/`) and cross-feature structural chrome (`layout/`) here once shared across features.
- **Shared utilities (`src/lib/`)**: Place domain-agnostic helpers, formatting utilities and shared client configuration here only when justified by real consumers.
- **No technical-layer buckets at `src/` root**: Avoid global `src/hooks/`, `src/types/`, `src/services/` or `src/store/` directories that scatter feature ownership.

## Approved dependency direction and isolation

Dependencies flow downward and remain acyclic:

`src/app` -> `src/features/<feature>` -> `src/components` -> `src/lib`

- `src/app/` may import from `@/features/<feature>`, `@/components/*` and `@/lib/*`.
- `src/features/<feature>/` may import from its own internal files, `@/components/*` and `@/lib/*`. It must not import from `@/app/*` or deep internals of another feature. When rare cross-feature coordination is needed, consume only the target feature's narrow public export or compose the features in `src/app/`.
- `src/components/` may import from `@/components/*` and `@/lib/*`, never from features or `src/app/`.
- `src/lib/` may import only from external packages and `@/lib/*`.
- **Proposed enforcement**: Layer-specific ESLint import restrictions are deferred until real feature modules exist.

## Approved App Router responsibilities and boundaries

- Keep `src/app/` thin: own route segments, route groups such as `(marketing)` or `(dashboard)` when layouts diverge, `layout.tsx`, `page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx` and metadata conventions, delegating product UI and domain logic to `src/features/`. The implemented split uses `(public)` for marketing, authentication and booking chrome and `(workspace)` for the corporate dashboard.
- Use route-private `_folders` inside `src/app/` only for non-routable helpers strictly tied to one route segment.
- In Next.js 16 App Router, `params` and `searchParams` are Promises and must be awaited (or read with React `use`). Use the global route type helpers (`PageProps<'/route'>`, `LayoutProps<'/route'>`, `RouteContext<'/route'>`) generated by `next dev`, `next build` or `next typegen`.
- With `typedRoutes: true`, literal `href` values in `next/link` and `next/navigation` are statically checked; cast dynamic non-literal routes with `as Route` only when needed.
- Use `src/proxy.ts` (replacing the deprecated `middleware.ts` convention) when request-level interception is needed in the internationalization or authentication milestones, keeping it lightweight with an explicit matcher excluding `_next/static`, `_next/image` and static assets.
- Add Route Handlers (`route.ts`) only when a genuine frontend-hosted server endpoint is required, not as a blanket mirror of backend routes.

## Approved Server and Client Component boundaries

- Use Server Components by default in `src/app/`, `src/features/` and `src/components/`.
- Place `'use client'` only on interactive leaf components (forms, pickers, filters, modals or motion-driven widgets) rather than layouts or full pages.
- Compose Server Components inside Client Component wrappers through `children` or `ReactNode` props instead of converting server subtrees to client code.
- Pass minimal, serializable props across the Server-to-Client boundary and exclude sensitive server fields. Use named exports rather than static compound members (such as `Menu.Item`) when crossing the boundary.
- Client Components still pre-render on the server; guard browser-only APIs (`window`, `document`, storage) inside effects or event handlers. Adopt `server-only` when server-only secrets or data modules are introduced.

## Approved state ownership

Keep state with the simplest owner that fits its lifetime and scope. Introduce a global client store only if a concrete requirement cannot be handled cleanly by these four mechanisms:

| State category | Owner                                                            | Intended scope                                                                                                                                |
| -------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Local UI state | React `useState` / `useReducer`                                  | Modals, drawers, navigation menus, transient toggles and UI interactions                                                                      |
| URL state      | `searchParams`, `[params]`, `useSearchParams` / `useRouter`      | Shareable non-sensitive filters, sorting, pagination and locale; never place sensitive booking details, personal data, tokens or auth in URLs |
| Form state     | React Hook Form and Zod (planned when needed)                    | Inquiry, booking, authentication and corporate dashboard forms                                                                                |
| Server state   | Server Component `fetch`; TanStack Query (installed when needed) | Initial server-rendered reads; interactive client queries, caching and mutations with `QueryClientProvider` scoped to the layouts using it    |

Keep language, market, currency and timezone as separate concerns per the [product guide](PRODUCT.md).

## Implemented internationalization architecture

- **Supported locales and routing**: Supports Arabic (`ar`, default), English (`en`) and French (`fr`) under locale-prefixed routes (`/ar`, `/en`, `/fr` with `localePrefix: "always"`). `generateStaticParams` and `setRequestLocale` keep `/[locale]` statically prerendered.
- **Default and persistence**: First-time visitors default to Arabic regardless of browser `Accept-Language` (`localeDetection: false`). The proxy persists the locale of document visits in a host-only `NEXT_LOCALE` cookie (`Path=/`, `Max-Age=31536000`, `SameSite=Lax`, `HttpOnly`, `Secure` over HTTPS). Cookie writes require a document GET (or an HTML request without fetch destination) and skip speculative loads. Unprefixed paths use a valid preference or Arabic.
- **Explicit URLs and unknown routes**: Explicitly requested supported locale URLs (`/ar`, `/en`, `/fr`) always resolve regardless of stored cookie preferences. Unsupported locales redirect once to the persisted or default locale prefix and render `src/app/[locale]/(public)/not-found.tsx` (via `src/app/[locale]/(public)/[...rest]/page.tsx`) with HTTP 404, no redirect loops and the public header and footer.
- **Type-safe messages and modules**: Organized JSON messages live in `messages/{ar,en,fr}.json`, wired via `src/lib/i18n/next-intl.d.ts` (`AppConfig`) and verified for structural key parity across all three locales at compile time in `src/lib/i18n/messages.ts`. Routing, navigation (`createNavigation`), request loading and metadata helpers live under `src/lib/i18n/`.
- **Navigation and static rendering**: `src/components/layout/language-switcher.tsx` uses document links so the proxy can set the cookie. Static links retain the pathname. After hydration, links include the query and fragment via a `<Suspense>` boundary. The server passes the translated label and keeps message catalogs out of the client provider.
- **Localized metadata**: `src/app/[locale]/layout.tsx` and `src/app/[locale]/(public)/page.tsx` generate localized metadata and relative `alternates` (`canonical`, `hreflang` and `x-default`) without inventing a production domain before `metadataBase` is configured. Page metadata owns alternates, with `x-default` pointing to Arabic. Automatic HTTP alternate links are disabled to avoid conflicting targets and advertising missing pages.
- **Domain independence**: Language stays independent of market, currency and timezone per the [product guide](PRODUCT.md). No global `timeZone` is hardcoded in `src/lib/i18n/request.ts`.

## Approved logical CSS conventions for RTL and LTR

Use Tailwind CSS v4 logical properties so layouts mirror automatically between `dir="rtl"` (`ar`) and `dir="ltr"` (`en`, `fr`):

- **Spacing**: Use `ms-*`, `me-*`, `ps-*` and `pe-*` instead of `ml-*`, `mr-*`, `pl-*` and `pr-*`.
- **Positioning**: Use `start-*` and `end-*` instead of `left-*` and `right-*`.
- **Borders and radii**: Use `border-s*`, `border-e*`, `rounded-s*`, `rounded-e*`, `rounded-ss*`, `rounded-se*`, `rounded-es*` and `rounded-ee*` instead of left/right physical utilities.
- **Alignment and floats**: Use `text-start`, `text-end`, `float-start` and `float-end`.
- **Icons and directional content**: Flip directional UI icons (such as arrows or chevrons) selectively with `rtl:rotate-180` or `rtl:-scale-x-100`, leaving brand marks and photography unflipped. Reserve physical directions or explicit `dir="ltr"` for inherently directional content such as phone numbers, coordinates or technical identifiers.

## Implemented design foundation

- **Tokens and dual-surface styling ([src/app/globals.css](../src/app/globals.css))**: Tailwind CSS v4 (`@theme inline`) defines semantic tokens for the default obsidian dark canvas (`#000000`, `#0E0E0E`, `#13100D`), champagne-gold brand accents and gradients (`#DBB882`, `#C39754`, `#AF804C`, `--gradient-brand-cta`, `--gradient-brand-metallic`), light modal/card surfaces (`.surface-light` `#FFFFFF`), corporate dashboard ivory surfaces (`.surface-ivory` `#FFF8EA`), workspace gold and KPI gradient tokens (`--color-workspace-*`), field surfaces (`#F4F6FA`), border radii (`4px`–`24px` and pill), and elevation shadows. Dark and elevated cards apply `.surface-dark` to restore dark semantic colors and the native color scheme inside light or ivory surfaces.
- **Contrast, focus and Forced Colors**: Gold buttons use obsidian ink (`#13100D`). The pressed secondary button uses black on `#9A703A` for 4.75:1 contrast. Fields use opaque `#6E7378` borders at rest. Keyboard focus uses `--masar-focus-ring` from the current surface with a 2px outline and offset. Forced colors use system colors for outlines and gradients.
- **Multilingual typography ([src/lib/fonts.ts](../src/lib/fonts.ts))**: Self-hosted SIL OFL 1.1 Google Fonts loaded via `next/font/google` (`IBM Plex Sans Arabic` for Arabic, `Baskervville` for English/French display headings, `DM Sans` for English/French UI/body) resolve dynamically by `<html lang>` with unitless line heights and a responsive `clamp()` display/heading scale. Fonts load on demand (`preload: false`). The language switcher selects the family for the script of each label. The Arabic and Latin UI substitutions await design approval. [Distributed notices](../public/design-licenses.txt) cover all three fonts and the four UI packages, including Feather-derived icons.
- **Responsive layout and UI primitives (`src/components/ui/`)**: Server-first named-export primitives (`Container`, `Separator`, `DirectionalIcon`, `Button`, `Card`, `Badge`, `Alert`, `Label`, `Input`, `Textarea`, `Checkbox`, `FormField`, `Skeleton`) built with `clsx`, `tailwind-merge`, `class-variance-authority` and `lucide-react` (`cn()` in [src/lib/utils.ts](../src/lib/utils.ts)). Shared `--site-container-max` (`80rem`, 1280px) and `--site-header-height` (`4rem` below 1280px, `4.75rem` from 1280px) tokens align the default `Container`, header, footer and marketing content at the 1280px frame with 16px/24px/32px responsive gutters; `Container` stays `48rem` for narrow reading columns and offers a `90rem` wide variant only when explicitly requested. Shared inputs use a 48px minimum height and 16px text; the compact auth card overrides fields to 40px mobile and 44px desktop while retaining 16px text. Pair `FormField` with `getFieldA11yProps` for labels, hints and errors. Set `required` on the native control as well as the field. An active `error` forces `aria-invalid` on inputs, textareas and checkboxes. The checkbox label provides a 44px minimum hit area. Its error ring uses the danger foreground for the current surface. Alerts pair icons with `role="alert"` or `role="status"`.
- **Directional icons and RTL behavior**: `DirectionalIcon` applies `rtl:rotate-180` automatically for directional icons; technical codes (such as hex color values) keep `dir="ltr"`.
- **Motion foundation**: Duration (`150ms`, `300ms`, `700ms`) and easing (`--ease-standard`, `--ease-luxury`, `--ease-smooth`) CSS tokens power compositor-friendly hover/press feedback, while spatial animations opt in strictly under `@media (prefers-reduced-motion: no-preference)`. `motion@15.0.1` powers marketing section reveal choreography wrapped in `<MotionConfig reducedMotion="user">` so OS reduced-motion preferences are honored, while a `<noscript>` fallback in [layout.tsx](../src/app/%5Blocale%5D/layout.tsx) guarantees content visibility when JavaScript is disabled.
- **Brand icon and dev specimen**: [src/app/icon.svg](../src/app/icon.svg) and [BrandMark](../src/components/layout/brand-mark.tsx) provide a minimal geometric monogram and localized typographic wordmark (`مَسَار` / `MASAR`) pending final brand artwork. A development-only verification route (`/[locale]/design-system`) conditionally imports `_components/specimen.tsx` during `next dev`. The route remains registered in production and returns HTTP 404 in all three locales. The specimen and interactive preview are excluded from production JavaScript.

## Implemented marketing website (MASAR-007A & MASAR-007B)

- **MASAR-007A (Homepage and Shared Layout)**: Visually approved 8-section homepage (`HomePageView`, `HeroBookingBar`, `HomePackages`, `HomeServicePillars`, `HomeHowItWorks`, `HomeWhy`, `HomeCorporate`, `HomeTestimonials`, `HomeClosing`) and consistent shared chrome (`SiteHeader`, `SiteFooter`) across all localized routes.
- **MASAR-007B (Remaining Marketing Pages & Privacy Hardening — Completed)**: All remaining localized marketing and legal pages are implemented, visually approved, independently reviewed and merged (`MASAR-007B-01` through `MASAR-007B-07`). About delivers the responsive hero, sloped gold introduction panel, brand showcase, founder editorial grid and shared sections. Services uses the same card order at every width and reuses the closing panel with a desktop corporate action and mobile booking action. Corporate routes quote requests to the corporate contact preview and links the closing panel to the same preview on desktop and booking on smaller screens. Experience pairs revised hero framing and embedded MASAR branding with the same closing actions as Corporate, alongside the Services hero framing refinement. Contact validates inquiries locally, displays the corporate hint for a single `topic=corporate` value, uses black text on golden actions, and renders an accessible responsive preview dialog that sends no inquiry data and requires JavaScript. Terms and Privacy share a server-rendered article with localized draft notices and three sections per document describing the frontend preview; formal production legal approval remains a pending pre-launch requirement. `HeroBookingBar` uses `method="dialog"`, omits input `name` attributes, disables submission before hydration, and displays localized no-JavaScript guidance so trip fields are never serialized into URLs (`MASAR-007B-07`). Booking and login launched as previews in MASAR-007. Documented residual launch risks (gold-surface contrast trade-offs, third-party asset licensing/redistribution clearance, Chromium-only automated E2E coverage, and deferred live integrations) remain preserved for pre-launch review.

- **Localized routes (`src/app/[locale]/(public)/`)**: Thin App Router pages export static `generateMetadata` with `getLocaleAlternates`, `setRequestLocale`, and page-view composition across `/`, `/about`, `/services`, `/corporate`, `/experience`, `/contact`, `/terms`, `/privacy`, plus the booking foundation at `/booking`, simulated registration at `/signup`, simulated standalone sign-in at `/login`, and simulated 4-step password recovery at `/forgot-password`. The `(workspace)` sibling group serves `/dashboard` without the marketing header or footer.
- **Shared navigation and footer (`src/components/layout/`)**: [SiteHeader](../src/components/layout/site-header.tsx) pairs [BrandMark](../src/components/layout/brand-mark.tsx), [SiteNavLinks](../src/components/layout/site-nav-links.tsx) (`aria-current="page"` highlighting), single-instance `LanguageSwitcher`, desktop actions, and [MobileNavDrawer](../src/components/layout/mobile-nav-drawer.tsx) (`aria-expanded`, `aria-controls`, Escape-to-close with focus return). [SiteFooter](../src/components/layout/site-footer.tsx) renders the obsidian 4-column footer linking company routes, destinations, services, and legal pages. Both chrome layers share the 1280px content rhythm; the sticky header is 64px on smaller screens and 76px from 1280px, and booking’s sticky summary offsets from `--site-header-height`.
- **Marketing feature module (`src/features/marketing/`)**: `home/`, `about/`, `services/`, `experience/`, `corporate/`, `contact/` and `legal/` colocate page views, related sections, CSS modules, tests and local assets. Other pages reuse home sections. The typed image manifest remains in [data/media.ts](../src/features/marketing/data/media.ts). The public route-group layout uses [shared motion primitives](../src/components/ui/motion-primitives.tsx).
- **Original local imagery (`public/images/marketing/`)**: Local WebP visuals, including six approved homepage package photos, are rendered through `next/image`. Hero LCP banners use `preload` and `fetchPriority="high"` while below-the-fold photography uses `loading="lazy"`. [Distributed notices](../public/design-licenses.txt) document fonts, UI icons, and `motion` (`MIT`).

## Implemented testing and CI foundation

- **Testing layers and placement**:
  - **Unit tests (`src/**/*.test.ts`)**: Run in Vitest with Node.js for pure utilities, configuration, catalog parity, metadata helpers and request proxy behavior.
  - **Component tests (`src/**/*.test.tsx`)**: Run in Vitest with `// @vitest-environment jsdom` ([vitest.config.mts](../vitest.config.mts), [vitest.setup.ts](../vitest.setup.ts)) and React Testing Library, preferring accessible role/label queries over DOM structure assertions. `next-intl` is inlined in `test.server.deps.inline` so Vitest resolves extensionless internal Next imports cleanly.
  - **End-to-end tests (`e2e/**/*.spec.ts`)**: Run in Playwright ([playwright.config.ts](../playwright.config.ts)) against the production Next.js server (`pnpm build` + `next start`). Verify async Server Components, App Router navigation, real cookies, HTTP status codes, redirects, headers, typography, keyboard focus, reduced motion, responsive overflow and production 404 gating.
- **Continuous integration ([.github/workflows/ci.yml](../.github/workflows/ci.yml))**:
  - Runs on pull requests and pushes to `main` with `contents: read` permissions, concurrency cancellation on pull requests, SHA-pinned third-party actions and explicit job timeouts.
  - Executes three parallel jobs: `Quality checks` (`pnpm install --frozen-lockfile`, `pnpm peers check`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`), `Build and E2E` (`pnpm build`, Chromium installation with system dependencies, `pnpm test:e2e`, failure-only artifact upload) and `Dependency audit` (`pnpm audit`).
- **Implemented `main` branch protection**: The active GitHub ruleset (`Protect main branch`) enforces pull requests, merge commits only, stale review dismissal on push, up-to-date branches and all three required GitHub Actions checks (`Quality checks`, `Build and E2E`, `Dependency audit`) with zero bypass actors. Force pushes, branch deletion, squash/rebase merges, auto-merge, automatic branch cleanup and linear history are disabled. Requiring zero GitHub approvals accommodates the sole owner while preserving independent review and explicit human approval of the final revision under the [workflow](WORKFLOW.md).

## Proposed environment and configuration boundaries

No environment variables or runtime configuration modules are implemented yet. When configuration needs arise, apply these conventions:

- `NEXT_PUBLIC_*` variables are inlined into the browser bundle and must never hold secrets, credentials or private endpoints. Access them statically (`process.env.NEXT_PUBLIC_*`) so Next.js inlines them reliably.
- Unprefixed variables are server-only (`src/app/`, Route Handlers, `proxy.ts`, `next.config.ts`).
- `.env*` files remain Git-ignored and live at the repository root (Next.js does not load `.env*` from `src/`). Add a tracked `.env.example` template, a typed environment access module and lint guards against scattered `process.env` reads once the first real environment variable is introduced.

## Approved service boundary and REST integration

Develop the frontend first. Use REST for future backend communication. Define API contracts when the relevant work begins.

**Proposed** — A separate Node.js backend using Express and PostgreSQL. The stack is undecided and no production backend or database is implemented here.

- UI components must not hardcode backend base URLs or parse raw transport responses inline.
- Keep endpoint functions, request/response validation and data mapping inside the owning feature's `api/` module when real consumers exist. Extract a shared transport helper under `src/lib/` only when concrete duplication justifies it—avoid premature API wrapper abstractions.
- Validate external API payloads at the boundary before exposing them to UI components.
- Use MSW at the HTTP boundary during frontend development so feature code stays independent of mock vs. live backends.
- **Open decisions**: Authentication and session mechanism, direct browser-to-backend calls vs. Next.js server-mediated (BFF) requests, and concrete REST contracts remain open until the authentication, booking, dashboard and backend integration milestones.

## Implemented booking foundation

Booking keeps journey state, handoff, checkout, identity, formatting and vehicle search in `model/` and step UI in `components/`, with tests beside their subjects. Marketing consumes the [booking handoff API](../src/features/booking/index.ts). Booking consumes the [auth API](../src/features/auth/index.ts) for controls, validation, simulation and types. Both booking and marketing use [shared date and time formatting](../src/lib/format-booking-datetime.ts).

The localized booking page combines its server-rendered header with [BookingJourney](../src/features/booking/components/booking-journey.tsx). Only the journey and package labels cross that client boundary. The [feature reducer](../src/features/booking/model/journey.ts) owns an in-memory draft, hydrated from a one-shot in-memory [handoff](../src/features/booking/model/handoff.ts) staged by the homepage search bar or package cards without URL or storage serialization. Active fields drive validation and summary content. Inactive values survive mode changes. Any change to active search criteria clears a prior vehicle selection and quote.

Vehicle availability and illustrative USD pricing run through a narrow async [simulation boundary](../src/features/booking/model/vehicle-search.ts) supporting Point-to-Point and Hourly custom fares, fixed package fares, scheduled class/model eligibility, on-demand class-only eligibility, capacity filtering, and deterministic loading, empty and recoverable error states. The form disables input before hydration, omits field names and uses the homepage's dialog submission pattern. It makes no network booking requests. Validation checks required fields, count ranges, positive duration and calendar and clock syntax. The [simulated access policy](BOOKING.md#implemented-simulation-policy) and passenger inputs live within the journey. Password and code entries stay in their form controls. Only the simulated identity and booking details enter the in-memory draft. Before review, the summary shows who the trip is for without displaying contact details; review and payment show the booking contact and passenger details, while confirmation renders only from the frozen receipt snapshot. The seven-step journey tracks read-only revalidation, an expiring hold and payment state through [isolated checkout simulations](../src/features/booking/model/checkout.ts) that mirror future REST contracts without collecting card data or serializing booking references and PII into URLs or Web Storage. Schedule eligibility, timezone policy, real authentication, production holds and payment, and authoritative backend confirmation remain deferred.

## Implemented authentication foundation

The localized `/signup`, `/login`, and `/forgot-password` pages share [AuthCardShell](../src/features/auth/auth-card-shell.tsx) for the obsidian canvas, warm radial glow, white card geometry, emblem header, field/label layout and status actions. The compact desktop card is 520px wide with 28px/32px padding, 40px/44px fields, 44px primary actions and a 42px Google button so login and all recovery steps fit above the fold at 1366×768 and 1440×900; mobile keeps 16px input text and 40px fields. [Login](../src/features/auth/login.tsx) validates email and a test password locally, reuses [simulateAccess](../src/features/auth/simulation.ts) for email and Google sign-in without an OTP step, links directly to `/forgot-password`, and keeps remember-me state in React state only. [ForgotPassword](../src/features/auth/forgot-password.tsx) runs a 4-step in-memory recovery simulation (email request via `simulateRecoveryRequest`, inline 6-digit OTP via `OtpVerificationPanel`, new password + confirmation via `PasswordInput` and `simulatePasswordReset`, and a gold-seal success card linking back to `/login`). No credentials, form fields, emails or remember-me state are serialized into URLs or Web Storage, and no real account, password update, or signed-in session is created. The localized Figma-aligned login copy lives under `auth.login.*`, recovery copy lives under `auth.recovery.*`, and the signup cross-link label lives at `auth.loginLink`.

## Implemented corporate workspace (MASAR-010A)

`src/app/[locale]/(workspace)/` owns `/dashboard` on a workspace-only layout with a single `main#main-content` and no marketing header or footer. Its `(public)` sibling keeps every existing URL and the localized 404. Both groups share the `[locale]` root layout, so locale validation, `setRequestLocale`, fonts and direction are unchanged.

[src/features/dashboard/](../src/features/dashboard/) keeps tenant-scoped types, deterministic fixtures and selectors in `model/`, and the workspace shell plus corporate overview in `components/`. The overview scopes trips and KPIs to the whole organization for the simulated `Corporate admin` role and to the member's own requested trips for `Corporate employee`; the `booked`/`inProgress`/`completed`/`cancelled` lifecycle is distinct from the prepaid `paid` payment status. The role switcher is explicitly a frontend preview: it performs no authorization, and the backend must enforce tenant and role boundaries. The shell reuses the shared button, card, badge, alert, skeleton, language switcher and brand mark, an ivory canvas (`.surface-ivory`), an obsidian 256px rail with a gold divider, and a native modal `<dialog>` drawer below 1024px that provides focus containment, Escape dismissal and focus return.

"Create new trip" stages a corporate in-memory [booking handoff](../src/features/booking/model/handoff.ts) carrying only the organization id and name, then navigates client-side to `/booking`. The journey shows a localized prepaid corporate notice while keeping the seven-step prepaid checkout unchanged. No corporate context, booking reference or PII enters URLs or Web Storage; signing out clears pending handoff state.

## Implemented corporate trips and trip detail (MASAR-010B)

`/[locale]/dashboard/trips` is statically prerendered from [src/app/[locale]/(workspace)/dashboard/trips/page.tsx](<../src/app/%5Blocale%5D/(workspace)/dashboard/trips/page.tsx>) inside the existing workspace shell. Sidebar Trips is a live link for both roles, Overview's View all trips link points to it, and the shell keeps the simulated role while navigating between workspace routes. The topbar uses a neutral Trips subtitle on that route so a November booking-month view never displays the December overview label.

[src/features/dashboard/model/](../src/features/dashboard/model/) enriches tenant-scoped trips with a UTC `scheduledAt` displayed in `Africa/Cairo`, booking `service` and `vehicleClassId` types, an optional model for class-or-model vehicle display, a unique prepaid `receiptReference` and the separate `paid` payment status. `filterTrips` always applies the role boundary before booking month, lifecycle status and case-insensitive text search across reference, passenger, requester, pickup and dropoff. December 2026 remains the default booking month with November and all months available. Filters and selected trips are in-memory only; search text, selections and PII never enter URLs or Web Storage. Lifecycle statuses remain separate from payment status; no approval or rejection states exist.

The trips card renders a semantic desktop table in an accessible scroll region with explicit Details buttons and stacked mobile cards below the `md` breakpoint with View details buttons. Loading, error, no-trips and no-matches states are modeled, and no-matches offers one-click reset. Trip detail is a labeled native modal `<dialog>`: it presents as an inline-end slide-over on desktop and a full-width vertically scrollable sheet at 375px. It displays lifecycle and paid-online payment badges, receipt reference, whole-dollar fare, route, Cairo scheduled and booking times, service, vehicle class/model, and distinct passenger and booking contact/requester with a booked-for-someone-else cue. It renders no cancel, modify or refund actions. The platform provides focus containment, Escape dismissal and focus return; selection is derived from the authorized filtered list, so a role or filter change that removes the open trip closes the dialog and clears selection immediately. Simulated client-side roles remain a frontend preview; backend tenant and role authorization remains future work.

## Implemented corporate expenses and statements (MASAR-010C)

`/[locale]/dashboard/expenses` is statically prerendered inside the existing workspace shell and `/[locale]/dashboard/expenses/[id]` is statically generated by `generateStaticParams()` from the statement IDs derived from the trip fixtures (`STM-2026-12` and `STM-2026-11`). Pages stay thin Server Components with localized metadata, `setRequestLocale`, relative locale alternates and `robots: { index: false, follow: false }`; unknown statement IDs call `notFound()` and render the localized workspace-scoped [not-found card](<../src/app/%5Blocale%5D/(workspace)/dashboard/expenses/%5Bid%5D/not-found.tsx>) inside `WorkspaceShell`. The admin sidebar exposes Expenses as a live link, route-aware shells show a neutral expenses subtitle on both list and nested detail routes, and simulated roles persist across client navigation until reload.

[src/features/dashboard/model/](../src/features/dashboard/model/) adds a simulated organization `taxId` without modifying the eleven trip fixtures. `ExpenseStatement` records (id `STM-YYYY-MM`, month, period bounds, issue date, current/closed cycle, paid status, counts and trips) are derived purely by grouping `TRIPS` by UTC `bookedAt.slice(0, 7)`, so statement paid totals, trip counts and lifecycle counts reconcile 1:1 with `workspaceSummary` and `filterTrips`; no separate statement fixture or postpaid invoice legacy exists. December 2026 is the current-month statement (`$2,050`, 10 trips) and discloses the `$120` cancelled prepaid trip (`trip_0003`) inside gross online payments; November 2026 is a closed statement (`$140`, 1 trip). `filterExpenseStatements` applies in-memory period and case-insensitive statement-ID/localized period search; filter text never enters URLs or Web Storage.

Both `CorporateExpenses` and `CorporateExpenseDetail` check the simulated admin role synchronously before deriving any statements, totals, tax ID or trips. Non-admin roles receive an immediate restricted-access card explaining that client-side role gating is a frontend preview while backend authorization enforces tenant and role boundaries, with links back to Overview and Trips; zero financial, tax or trip data reaches the DOM. The list adapts the workspace visual language into a dark latest-statement hero with a code-drawn locale-neutral MASAR circular emblem and two balanced CTAs (View statement and View all trips), plus an ivory-card statements table on `md+` and stacked mobile cards below `md`. Its period `<select>` sizes with `w-auto` and logical `ps-4 pe-10` so every localized option clears the chevron without clipping, and loading, empty, no-match and error states are modeled. Detail provides a breadcrumbed header, print action with honest helper text, a three-column metadata card (organization with simulated tax ID `123-456-789`, statement period and settlement), a constituent-trips section distinguishing `MSR-...` trip references from individual `RCP-...` receipt references with passenger/requester cues, and a reconciled totals card whose `Total paid` uses `tabular-nums` and ceiling-checked `text-brand-link` contrast on the light surface with no Pay now action.

Print/PDF stays browser-native: `window.print()` opens the browser dialog and automated PDF export remains pending backend integration. The global print stylesheet sets A4 with 14mm margins, a crisp white background and dark ink; workspace `print:hidden` rules remove the sidebar, topbar, drawer, screen header and interactive actions, the detail page renders a print-only MASAR letterhead with statement ID and simulated-preview notice, the semantic desktop table is forced visible in print even at narrow widths, mobile cards are hidden, and `thead`/`tr` rules repeat headers and avoid splitting rows across pages.

## Implemented corporate members and invitations (MASAR-010D)

`/[locale]/dashboard/members` is statically prerendered from [src/app/[locale]/(workspace)/dashboard/members/page.tsx](<../src/app/%5Blocale%5D/(workspace)/dashboard/members/page.tsx>) inside the same workspace shell, with localized metadata, `setRequestLocale`, relative locale alternates and `robots: { index: false, follow: false }`. Sidebar Members is now a live link in the admin branch and hidden from employees, and the shell renders a neutral `membersSubtitle` on that route instead of the overview month label.

[src/features/dashboard/model/](../src/features/dashboard/model/) enriches `CorporateMember` with organization scope, normalized work email, account status (`active`, `pending` or `disabled`) and optional invitation timestamps, populating the six fictional Nukhba members without changing the eleven trip fixtures. Pure selectors (`getMemberTripCount`, `getMemberSummary`, `filterMembers`, `isLastActiveAdmin`) and discriminated in-memory mutations (`inviteMember`, `resendInvitation`, `cancelInvitation`, `changeMemberRole`, `disableMember`, `reactivateMember`) own the roster lifecycle. Per-member trip counts reconcile with all eleven organization trips, invitations normalize email case-insensitively, reject duplicates across all statuses with status-specific errors, use deterministic `usr_nukhba_invite_NN` IDs and prepend pending members. Both role demotion and account disabling are blocked by the Last Active Admin guardrail whenever no other active corporate admin remains.

[src/features/dashboard/components/admin-restricted-state.tsx](../src/features/dashboard/components/admin-restricted-state.tsx) centralizes the synchronous restricted card shared by expenses and members, preserving `data-expenses-restricted` and adding `data-members-restricted` plus `data-admin-restricted` scope markers. `CorporateMembers` checks the simulated admin role before deriving any roster counts or rendering controls; switching to an employee unmounts the admin view, closes any open invite dialog or row menu and reveals zero member emails, counts or roster controls. Simulated client-side roles remain a frontend preview; backend tenant and role authorization remains future work.

The members view presents four white KPI cards with tinted 48px icon badges and tabular counts that update live after every mutation, plus a light roster card. A semantic `<search>` toolbar pairs a status `<select>` sized with `w-auto` and logical `ps-4 pe-10` with a labelled `<Input type="search">` and reset action. Desktop `md+` renders a semantic table with explicit `th scope` headers, 44px action triggers and fixed-position portal menus that flip upward at the viewport bottom, align logically in RTL/LTR, clamp inside the viewport, close on Escape, outside pointer, scroll and resize, and restore focus to the trigger. Below `md`, stacked cards expose status-aware action buttons with `min-h-11` targets and inline Last Active Admin explanation. Loading, empty, no-match and error states are modeled, and one `role="status"` live region announces mutation confirmations and live filtered counts. Filters, roster mutations and PII stay in memory and never enter URLs or Web Storage.

Inviting a member uses a native modal `<dialog>` with focus containment, Escape dismissal, backdrop close and focus return to the trigger. The centered ivory header includes a `UserPlus` badge, title and concise Single Identity/simulated-preview disclosure. The controlled form omits `name` attributes and URL serialization, labels Full name as optional (falling back to the normalized work email as the primary label until acceptance), requires a normalized work email with inline `aria-invalid`/`aria-describedby` errors and first-invalid-field focus, and offers a bounded Employee/Corporate admin role select. Successful invitation closes the dialog, prepends the pending member, updates KPIs live and announces confirmation through the status region.

## Approved booking boundaries

Apply the [booking requirements](BOOKING.md) within the feature structure above. Compose entry points through the app or a narrow booking feature export. Reuse shared design primitives and server-render the surrounding layout. Keep interactive steps in client components with local state. Prefer the approved React Hook Form and Zod direction when needed. A multi-step journey alone does not justify a global state library.

Keep realistic, deterministic simulations clearly labeled. Separate simulated service outcomes from presentation where useful. Use MSW when mocking HTTP. Avoid speculative service layers, microservices, Redis and queues. Keep personal data, sensitive trip details, credentials and tokens out of URLs, including during entry, authentication and navigation.

## Approved error-handling conventions

`src/app/[locale]/(public)/not-found.tsx` is implemented for localized 404 responses; `error.tsx` and `global-error.tsx` boundaries are deferred until design and UI foundations are in place. Follow Next.js App Router conventions when implementing them:

- **Expected errors** (validation failures, 4xx responses, missing records): Model expected failures as typed return values (including Server Function `useActionState` payloads) and render accessible inline messages; call `notFound()` from `next/navigation` for missing resources paired with `not-found.tsx`.
- For **HTTP responses**, `fetch` does not reject its promise solely because the server returns a 4xx or 5xx status. Feature API modules must check `response.ok` or `response.status`. Return typed results for expected failures. If an error boundary should handle an unexpected response such as HTTP 503, throw an error and let it propagate during rendering or within a React transition.
- **Unexpected exceptions** can reach the nearest error boundary during rendering, including asynchronous Server Component rendering. Unhandled errors within React transitions started with `startTransition` from `useTransition` also reach the nearest boundary. Ordinary event handlers and asynchronous callbacks running outside rendering, such as timers, generally require explicit error handling.
- Use segment-level `error.tsx` and root `global-error.tsx` Client Components. Type `error` as `unknown` and narrow with `instanceof Error`. Prefer `retry()` to refetch and re-render the segment. Reserve `reset()` for clearing error state without refetching. Render self-contained `<html>` and `<body>` elements with standalone styling in `global-error.tsx`.
- Never expose stack traces or sensitive diagnostics in production; Server Component error details are hidden in production and matched via `error.digest`.
- Use `catchError` from `next/error` when an isolated component-level boundary is needed outside route segments.

## Approved public assets and static resources

- Serve static runtime files from `public/` (created when the first asset is added), grouped by purpose in lowercase `kebab-case` (for example `public/images/...`). Note that Next.js serves `public/` assets with `Cache-Control: public, max-age=0`.
- Place App Router metadata files (`favicon.ico`, `icon.*`, `apple-icon.*`, `opengraph-image.*`, `robots.ts`, `sitemap.ts`) inside `src/app/` rather than `public/`.
- Load fonts through `next/font` (`next/font/google` or `next/font/local`).
- Prefer `next/image` for suitable content photography and media; use static imports for bundled local images when intrinsic dimensions and blur placeholders are helpful, and keep inline SVG components for UI icons that need `currentColor` or RTL adaptation.
- Keep confidential materials and private design references out of the repository.

## Approved naming, imports and file organization

- **Files and folders**: Use lowercase `kebab-case` (such as `booking-form.tsx` or `use-fare-estimate.ts`), except Next.js dynamic, group and private route segments (`[slug]`, `(group)`, `_private`) and standard root configuration files.
- **Symbols**: Use `PascalCase` for React components, types and interfaces; `camelCase` for functions, variables and `use*` hooks; and `SCREAMING_SNAKE_CASE` for environment variable keys and true constants.
- **Exports**: Prefer named exports. Use default exports only where Next.js file conventions or root tool configs require them (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `next.config.ts`, `eslint.config.mjs`).
- **Imports**: Use `@/*` across architectural layers, relative paths (`./`, `../`) within a single feature module, and `import type` for type-only imports.

## Approved additions

The following choices are planned. Introduce each when its use case arises, without adding speculative packages ahead of need. See the [roadmap](ROADMAP.md) for milestone order.

| Concern              | Direction                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| UI components        | Foundational primitives implemented (`src/components/ui/`); continue selective shadcn/ui adoption as feature needs arise. |
| Server state         | Use TanStack Query for server state management.                                                                           |
| Forms and validation | Use React Hook Form and Zod.                                                                                              |
| HTTP mocks           | Use MSW to simulate API responses during frontend development.                                                            |
| Animation            | CSS transitions and Motion (`motion@15.0.1`, `<MotionConfig reducedMotion="user">`) for marketing reveals.                |
