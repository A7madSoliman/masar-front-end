# Development roadmap

## Approved sequence

1. Project foundation — completed (MASAR-001).
2. Context engineering — completed (MASAR-002).
3. Architecture and technical configuration — completed (MASAR-003).
4. Internationalization — completed (MASAR-004).
5. Testing and CI foundations — completed (MASAR-005).
6. Design foundation — completed (MASAR-006).
7. Marketing website — completed across two delivery milestones:
   - **MASAR-007A**: Homepage and Shared Layout — completed.
   - **MASAR-007B**: Remaining Marketing Pages (About, Services, Corporate, Experience, Contact, Legal) and booking form privacy hardening (`MASAR-007B-01` through `MASAR-007B-07`) — completed. All marketing and legal pages are implemented, visually approved, independently reviewed and merged; production legal approval of Terms and Privacy copy remains a pending pre-launch requirement.
8. [Booking system](BOOKING.md) — simulated journey complete through **MASAR-008D** and Booking UI/UX refinement (**Approved** human visual sign-off) before authentication.
9. Authentication — **MASAR-009A** implements simulated standalone registration, **MASAR-009B** implements the shared authentication card shell and simulated standalone login, and **MASAR-009C** implements the 4-step standalone password recovery flow and wires `/login` to `/forgot-password`.
10. Corporate dashboard — **MASAR-010A** delivers the workspace shell, corporate overview and in-memory corporate booking handoff; **MASAR-010B** delivers corporate trips and trip detail; **MASAR-010C** delivers prepaid monthly expense statements and statement detail; **MASAR-010D** completes the core corporate dashboard views with corporate members, roles, invitations and account lifecycle management.
11. Personal account — **MASAR-011A** delivers the standalone `AccountShell`, the `/account` overview and `/account/bookings` with individual prepaid receipts and print-ready receipt sheets; **MASAR-011B** (approved, next pull request) adds Profile & security and the `/login` / `/signup` success cross-link to `/account`. Saved addresses are out of scope.
12. Quality and optimization.
13. Portfolio and delivery.
14. Backend development and integration.

Apply the [engineering standards](CONSTITUTION.md) at every milestone. Testing infrastructure and focused optimization have dedicated milestones, while quality, accessibility, security and testing remain part of each change.

## MASAR-008 sequence

- **MASAR-008A** — **Implemented** — [Requirements and booking foundation](BOOKING.md).
- **MASAR-008B** — **Implemented** — Connected homepage trip search, package entry and deterministic simulated vehicle selection.
- **MASAR-008C** — **Implemented** — Simulated conditional authentication, guest access and passenger and booking contact details.
- **MASAR-008D** — **Implemented** — Review revalidation states, atomic simulated holds with expiry and renewal, simulated payment outcomes, frozen confirmation receipt and new booking reset. Deterministic unit, component and localized E2E coverage exercises the [acceptance criteria](BOOKING.md#acceptance-criteria) across Arabic, English and French.
- **Booking UI/UX refinement** — **Implemented** — Dedicated dark Obsidian & Gold checkout shell with responsive stepper, 65/35 desktop sticky summary split, collapsible mobile summary, tokenized step layouts, review quick-edit links, guest gateway skip, OTP resend cooldown and cleaned simulation copy. MASAR-008 human visual sign-off is **Approved**.

## Authentication

- **MASAR-009A** — **Implemented** — Localized `/signup` with email, phone, password confirmation, a simulated email verification dialog and a simulated Google shortcut, aligned to the Figma signup desktop/mobile and OTP modal references. [Shared auth controls](../src/features/auth/) also power the inline booking gateway. No real accounts or persistent sessions. Human visual and functional acceptance is pending.
- **MASAR-009B** — **Implemented** (**Approved** human visual and functional acceptance) — Shared `AuthCardShell` and standalone localized `/login` with simulated email and Google sign-in (no OTP), React-state-only remember-me, accessible inline errors and a simulated signed-in success state.
- **MASAR-009C** — **Implemented** — Standalone localized 4-step `/forgot-password` recovery flow (email request, inline 6-digit OTP verification, new password + confirmation, and gold-seal success state returning to `/login`) reusing `AuthCardShell`, `OtpVerificationPanel` and `PasswordInput`, with `/login`'s `"Forgot password?"` control wired directly to `/forgot-password`. No real emails, password updates, or URL/storage writes. Human visual and functional acceptance is pending.

## MASAR-010 sequence

- **MASAR-010A** — **Implemented** (human visual and functional acceptance granted; merged in PR #28) — `(public)`/`(workspace)` route groups preserve every public URL while isolating the corporate workspace shell, a role-aware corporate overview (admin versus employee scoping) and the prepaid corporate booking handoff. Simulated client-side roles are a frontend preview; backend tenant and role authorization remains future work.
- **MASAR-010B** — **Implemented** (human visual and functional acceptance granted; merged in PR #29) — Enriched tenant-scoped trip fixtures, role-first in-memory booking-month, lifecycle-status and text search filtering, the localized `/dashboard/trips` list with semantic desktop table and stacked mobile cards, and an accessible native `<dialog>` slide-over trip detail. Detail shows lifecycle status separately from paid-online payment status, unique prepaid receipt references, Cairo schedule times, vehicle class/model and distinct passenger versus requester. Filters and selected trips never enter URLs or Web Storage; role or filter changes that revoke access close the dialog immediately. Simulated roles remain a frontend preview.
- **MASAR-010C** — **Implemented** (human visual and functional acceptance granted; merged in PR #30) — Admin-gated prepaid corporate expenses at `/dashboard/expenses` and statement detail at `/dashboard/expenses/[id]`, derived purely from the existing trips grouped by UTC booking month (`STM-2026-12` current month and `STM-2026-11` closed statement) so paid totals reconcile 1:1 with the overview and trips selectors. The list provides a latest-statement hero with MASAR emblem and two CTAs, in-memory period and localized search filtering, semantic desktop table and mobile cards, plus loading, empty, no-match and error states. Detail shows organization metadata with a simulated tax ID, statement period and settlement, distinct trip and individual receipt references, passenger/requester cues, reconciled totals with honest cancelled-prepaid gross-payment disclosure and a print-only letterhead via `window.print()`. Sidebar and topbar mark Expenses live for admins, employee roles see a synchronous restricted state without financial data, unknown statement IDs return a localized workspace 404, and no filter or PII state enters URLs or Web Storage. Simulated roles remain a frontend preview.
- **MASAR-010D** — **Implemented** (human visual and functional acceptance granted; merged in PR #31) — Admin-gated corporate members at `/dashboard/members` with live four-card KPIs (total, active, pending, disabled), status and search filtering inside a semantic `<search>`, an accessible desktop roster table with overflow-safe fixed-position row menus and stacked mobile cards, and a native invite `<dialog>` with normalized email validation, status-specific duplicate feedback, optional full name and bounded role selection. Pure in-memory member lifecycle mutations cover invite, resend, cancel, role change, disable and reactivate, reconciling trip counts 1:1 with the eleven organization trips and blocking both demotion and disabling of the Last Active Admin. Shared `AdminRestrictedState` gates both expenses and members synchronously, closing open overlays and revealing no roster or financial data to employees. The Members sidebar link and neutral topbar subtitle are live for admins; filters, roster changes and PII never enter URLs or Web Storage. Simulated roles remain a frontend preview.

## MASAR-011 sequence

- **MASAR-011A** — **Implemented** (awaiting human visual and functional acceptance) — Personal account routed under `(workspace)/account` with its own obsidian `AccountShell` and zero corporate role switcher or organization context. A fictional `Tarek El-Masry` personal persona owns six deterministic prepaid bookings across `booked`, `inProgress`, `completed` and `cancelled` states with separate `paid` payment status, unique `MSR-YYYYMMDD-NNNN` trip references and unique individual `RCP-YYYYMM-NNNN` receipts. `/account` renders live summary KPIs, a highlighted next upcoming trip and recent bookings; `/account/bookings` adds in-memory status and search filtering, a semantic desktop table, stacked mobile cards and an accessible native booking/receipt dialog showing separate trip and payment statuses, passenger versus booking contact, Cairo schedule, whole-USD paid fare and a calm concierge note without Cancel, Modify or Refund controls. `window.print()` outputs a dedicated `print:block` MASAR Individual Prepaid Receipt sheet with a simulated-preview notice while shell chrome, screen content and the dialog stay hidden. All booking and sign-out actions clear any staged booking handoff; filters and selections never enter URLs or Web Storage. Saved addresses are out of scope.
- **MASAR-011B** — **Approved** — `/account/profile` combining Profile and Account Security, plus the `/login` and `/signup` success cross-link to `/account`.

**Open** — Placement of the [platform admin milestone](PRODUCT.md#approved-future-modules) in the wider sequence.
