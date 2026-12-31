# MASAR-008 booking requirements

**Implemented** — The localized `/booking` [foundation](ARCHITECTURE.md#implemented-booking-foundation) connects the homepage Point-to-Point / Hourly search bar and predefined package cards via a one-shot in-memory handoff without URL serialization, validates trip inputs, updates a live summary and provides interactive simulated vehicle selection (class or specific model for scheduled trips, class-only for on-demand trips, capacity enforcement, fixed package vs. illustrative custom USD fares, loading/empty/error states, and stale quote invalidation on trip edits). Direct `/booking` entry opens an empty draft. The booking gateway and passenger form run locally. Review revalidation, expiring simulated reservation holds, simulated payment outcomes and a frozen confirmation receipt complete the seven-step journey in memory. The Booking UI/UX refinement delivers a dedicated dark Obsidian & Gold checkout shell with a responsive stepper, desktop sticky summary split, collapsible mobile summary, tokenized step layouts, review quick-edit links, guest gateway skip, OTP resend cooldown and cleaned simulation copy. MASAR-008 human visual sign-off is **Approved**. Standalone login is implemented separately in **MASAR-009B**; the booking gateway below remains its own in-memory simulation.

**Approved** — This document defines the frontend target. Simulate authentication, availability, holds and payment. Clearly identify simulations throughout, including confirmation. Never collect real card information. See the [product scope](PRODUCT.md), [engineering boundaries](ARCHITECTURE.md#approved-booking-boundaries) and [booking sequence](ROADMAP.md#masar-008-sequence).

## Approved journey

Use one journey for the homepage form, direct booking page and predefined packages. Carry forward valid inputs and package context without duplicate entry. Corporate entry from the workspace reuses the same journey through an in-memory handoff. These logical steps can share routes.

1. **Trip details** — Choose service and timing independently. On-demand requests the earliest available service with no guarantee of immediate confirmation.
2. **Vehicle selection** — Show availability and upfront pricing alongside passenger and luggage capacities. MASAR assigns the physical vehicle. Never offer individual vehicles or registration plates for selection.
3. **Conditional authentication gateway** — Offer Google Sign-In, email sign-in or registration, and guest checkout without an account. Skip redundant prompts for signed-in customers. Preserve the draft through authentication. Request an email one-time password (OTP) only when verification is needed. Avoid repeating verification for an already verified email identity.
4. **Passenger and booking contact details** — Distinguish the registered customer (if any), booking contact and passenger. Support booking for oneself or another passenger. Allow an optional flight number for relevant airport trips.
5. **Booking review and availability revalidation** — Present trip, vehicle, passenger, contact and agreed charges before payment. Recheck availability before creating a hold. Search results alone reserve nothing.
6. **Temporary reservation hold and online payment** — Create an expiring hold after successful revalidation. Require full online payment before confirmation. Show processing, failure, cancellation and expiration separately. An expired hold requires renewed availability validation and a new hold before payment can proceed.
7. **Booking confirmation** — Show a booking reference, trip timing and service, vehicle choice, confirmed price and payment status. Future real confirmation requires authoritative backend verification. Client navigation alone can never establish success.

### Vehicle eligibility

| Service        | Scheduled                                                 | On-demand  |
| -------------- | --------------------------------------------------------- | ---------- |
| Point-to-point | Class or specific model subject to confirmed availability | Class only |
| Hourly         | Class or specific model subject to confirmed availability | Class only |

Load price and availability together efficiently. Show loading, empty, error and changed-availability states with appropriate next actions. Keep a minimal stepper, live summary and backward navigation. Retain valid information across steps. When an edit affects price, capacity or availability, invalidate or revalidate affected choices before continuing.

### Price and consent

Calculate custom point-to-point and hourly fares. Use fixed prices for predefined chauffeur packages. The [homepage preview](PRODUCT.md#approved-homepage-package-preview) supplies no live quote.

- **Estimate** — Label an indicative amount clearly.
- **Valid quote** — Show the current offer, currency and charges for the selected details. Present changed charges for agreement before payment.
- **Confirmed price** — Protect the agreed price unless the customer agrees to a booking modification.

## Approved design review decisions

The review covered five desktop and five mobile frames. Keep the original layout and premium, minimal direction. Replace legacy EEC branding with MASAR. Use compact vehicle imagery and concise class and model information. Avoid oversized images, galleries, excessive animation and irrelevant specifications.

The journey above incorporates the added authentication gateway, conditional email OTP, booking for others and operational states. Clarify checkout charges, improve mobile reading order so customers can review details before paying, and provide meaningful confirmation details.

## Outside MASAR-008

- Flight ticket uploads, live flight tracking, coupons and promotions, Apple Sign-In and live GPS tracking.
- Provider portal, driver application, corporate postpaid credit billing and all [future account and administration modules](PRODUCT.md#approved-future-modules).
- Real authentication or payment integrations, production backend and database work. Payment integration in test mode is a future backend target.

## Implemented simulation policy

Use fictional data only. A selected vehicle and quote unlock guest access, simulated Google sign-in or email access. Guests need no account or verification. Google uses a sample customer. Email sign-in accepts a valid address and any test password of at least eight trimmed characters. Use `error@example.com` to exercise failure and retry. These sign-in paths represent verified identities and skip verification on return.

**MASAR-009A** — The standalone `/signup` dialog and inline booking gateway share [simulated access and validation](../src/features/auth/simulation.ts), Google and password controls, and six verification digits in left-to-right order. Standalone success creates no booking identity. Booking retains its own guest option, draft, customer email prefill and gateway skip behavior. **MASAR-009B** (**Approved**) adds standalone localized `/login` on the shared [`AuthCardShell`](../src/features/auth/auth-card-shell.tsx), reusing the same simulated email and Google access without OTP while keeping remember-me in React state. **MASAR-009C** adds the 4-step standalone `/forgot-password` recovery simulation (email request, inline OTP `123456`, new password + confirmation, and success returning to `/login`) and links `/login` directly to `/forgot-password`; human visual and functional acceptance for `MASAR-009C` is pending.

Within the booking gateway, registration alone asks for the six-digit test code `123456` within 60 seconds. Resend restarts the timer with the same fixture. No email, OAuth, account, session or real security check exists. Production verification and password policies remain open.

**Corporate handoff (MASAR-010A)** — The corporate workspace stages `{ kind: "corporate", organizationId, organizationName }` in memory before client-side navigation to `/booking`. The handoff carries no passenger, contact, payment or credential data, is consumed once by the journey reducer, and is never serialized into URLs, cookies or Web Storage. Signing out clears any pending handoff. The journey displays a localized prepaid corporate notice for the simulated organization while all seven steps, payment, holds and confirmation remain the same prepaid journey. The organization context grants no access, pricing or authorization; real tenant and role checks remain backend work.

A verified address prefills an empty or invalid contact email. Customers can edit the booking contact separately and identify another passenger by name and phone. Checking details validates the form locally and advances to review.

### Review, hold and simulated payment

The [checkout simulations](../src/features/booking/model/checkout.ts) mirror future REST contracts without network I/O: read-only revalidation, atomic hold creation with an expected total, and payment submission with an idempotency key. Entering review runs a read-only availability and price check and creates no hold. Deterministic triggers in trip pickup/destination or booking contact/passenger fields exercise the states: `SIMULATE_PRICE_CHANGE` increases the total by USD 25, `SIMULATE_PRICE_DROP` decreases it by USD 15, `NO_AVAILABILITY` loses availability, and `SIMULATE_ERROR` fails the service. An increased total requires explicit acceptance before continuing and re-prompts if the customer leaves and re-enters review without accepting; a decrease updates the summary clearly. Unavailable review offers changing the vehicle while keeping trip and passenger details, and an error offers retry.

Creating a hold revalidates atomically against `expectedTotal` and rejects price, availability or service drift. Holds expire after 10 simulated minutes using the service clock and show a calm low-time warning inside the final minute. The payment step never collects card details; clearly labeled simulation controls exercise Success, Failure, Cancellation and Expire hold now. Processing locks payment and back controls. Failed or cancelled payments leave the active hold usable for immediate retry, while an expired hold stays on the payment step with payment disabled and a Revalidate & Renew Hold action.

A successful simulation produces an immutable `ConfirmedBooking` with an `MSR-...` reference, confirmation time, frozen trip, vehicle, passenger and quote snapshot, and paid status. Confirmation renders only from that snapshot, with a simulation notice, reference copy action, full summary and next-step note. Start a New Booking clears the draft and confirmation while preserving a signed-in customer session; Return to Home opens the localized homepage. Booking references, trip details, contact and passenger data are never placed in URLs, query parameters or Web Storage, and direct navigation cannot fabricate confirmation. Any edit to trip, vehicle or passenger details invalidates revalidation and clears an active hold and payment state. Production payment integration, authoritative backend confirmation, real hold allocation rules and persistence remain open.

The airport pickup checkbox is an illustrative frontend control. It reveals an optional flight number without inferring eligibility from location text. Changing pickup location clears both fields. Changing timing or the active pickup date or time clears the flight number only. Destination, capacity and other unrelated edits preserve both fields.

### Implemented Booking UI/UX refinement

The `/booking` page was detached from the deferred login preview shell and renders `BookingPage` inside the default-width `Container` with an official booking header, brief subtitle, honest simulation badge and no duplicate preview footer CTAs. Steps one through six use a desktop split of roughly 65% active step and 35% sticky `Trip summary` card; smaller screens show a compact gold progress stepper and a collapsible summary bar above the active step. Confirmation renders a centered receipt without the sidebar. Desktop steppers mark completed steps with a gold check, the active step with a gold glow and upcoming steps muted.

All booking surfaces use the design-token radii (`--radius-lg`, `--radius-md`, `--radius-sm`, `--radius-xs`, `--radius-pill`) and logical direction utilities for RTL/LTR parity. Trip details group service/timing segmented pill toggles, route, schedule and passenger/luggage fields with Lucide start adornments. Vehicle cards use elevated surfaces with a selected gold glow, icon capacity badges and scheduled-only model pills inside the selected card. The gateway visually separates account sign-in/registration from guest checkout and presents a gold-bordered OTP card. Passenger details group rider choice, booking contact, other-passenger details and an airport/flight sub-card with a plane icon, and guest access offers a subtle switch-to-sign-in action. Review renders grouped trip, vehicle and passenger sections with quick `Edit` links that retain reducer invalidation and price-consent re-entry rules, plus a previous-versus-updated total comparison card. Payment presents a gold hold-countdown header that warms under 60 seconds, a primary checkout surface and a compact `Simulation Controls` box. Confirmation presents a centered gold-accented receipt with a prominent `dir="ltr"` reference, copy feedback, frozen summary and only the new-booking and return-home actions.

Legacy preview copy is removed from the booking header, metadata, homepage booking-bar notices, JavaScript fallback and confirmation next-step note while preserving truthful simulation disclosure. Passenger details use their own notice instead of the gateway test-password text. Legal drafts remained unchanged at that milestone; `/login` was still a preview then and is now implemented in MASAR-009B. Once guest access is selected, advancing from vehicle selection skips the gateway on later trip or vehicle edits; the passenger-details sign-in action can still return to the gateway. OTP resend is disabled during the 60-second code countdown, displays remaining seconds and re-enables at zero. MASAR-008 human visual sign-off is **Approved**.

### Implemented FE-INT-10 session and booking hardening

- **Fail-closed Step-1 fleet capacity**: Step 1 validates passengers and luggage against the active capacity envelope from `GET /api/v1/booking/fleet-capacity`, which is fetched server-side during booking page rendering. Production builds and SSR require `BACKEND_INTERNAL_URL` to be configured so the same-origin `/api/v1/*` proxy can reach the backend. Missing, unavailable, or invalid capacity never skips validation: `null`/`undefined` capacity reports `fleetUnavailable`. When SSR returns `null`, the browser retries the endpoint once; while that retry is in flight, `deferred.booking.journey.loadingCapacity` is shown and Next is disabled. If the retry fails or returns an invalid payload, capacity stays `null`, `fleetUnavailable` renders inline under Passengers with a Retry button, focus moves to `#trip-passengers`, and submit stays blocked. Once a valid envelope loads, over-maximum counts (`999/999`), no-single-class combinations, and identical pickup/dropoff locations remain inline Step-1 errors.
- **Gateway session gating and auto-advance**: When `AuthSessionProvider` is present, the booking gateway hides the login form and Continue as guest while the session is `loading`, `error`, or `authenticated`. Loading and authenticated states render a neutral session-check state; `error` renders `AuthSessionUnavailable` with `refreshSession`, and guest checkout is never offered while auth state is unresolved. Once an authenticated session resolves at the gateway, the journey reducer advances to Passenger details and locks the contact email to the session account email. Isolated renders without a session provider preserve the local email/guest gateway behavior.
- **Search validation error mapping**: `POST /api/v1/booking/search` `VALIDATION_ERROR` field errors are mapped onto Step-1 inline issues and clear on edit, without showing raw backend English text. Supported mappings include required fields, identical pickup/dropoff (`sameLocation`), past/invalid schedules, whole-number/at-least-1 count errors, maximum-bound errors (`cannot exceed` for passengers, luggage, and hours), and oversized pickup/dropoff locations (`too long`).

### Implemented FE-INT-12 non-PII draft persistence

- **Session-scoped non-PII draft (`src/features/booking/model/draft-storage.ts`)**: Stores only `{ version, savedAt, ownerUserId, step, trip, packageId, vehicle }` under `masar.booking.draft.v1` in `window.sessionStorage` (never `localStorage`, URL params, or corporate org identifiers) with a 30-minute TTL and safe `try/catch` guards. Payloads containing any forbidden PII/checkout key (`details`, `access`, `hold`, `guestHoldToken`, `revalidation`, `payment`, `cardLast4`, `confirmation`, `reference`, `name`, `email`, `phone`, `passengerName`, `passengerPhone`, `organizationId`, `organizationName`, `quote`) or failing schema/version/TTL validation are discarded immediately.
- **Safe restore, clamping, and precedence (`use-booking-journey.ts`)**: A fresh homepage handoff always overrides and clears any stored draft. Restoration waits until auth session resolution completes (`session.status !== "loading"`), discards any draft whose `ownerUserId` does not match the current resolved user (including signed-out after signed-in or account switch), validates restored `trip` inputs via `validateTrip(trip, Date.now(), fleetCapacity)` (clamping invalid/past Cairo trips or unavailable capacity back to editable `"trip"`), and clamps any step beyond `"vehicle"` (`"gateway"`, `"details"`, `"review"`, `"payment"`) safely back to `"vehicle"` while triggering a fresh live vehicle search. Saved vehicle choices are re-applied only when the fresh search confirms availability and capacity eligibility.
- **Cleanup without `beforeunload` prompts**: The draft is cleared on reaching `"confirmation"`, explicit `newBooking` reset, and `signOut()` in `AuthSessionProvider` (`session-context.tsx`). No disruptive `beforeunload` confirmation prompt is registered.

## Open decisions

- Which trip context establishes airport pickup eligibility in production and when to offer the flight field.
- Production fare formulas and quote validity rules.
- Guest verification policy and secure draft persistence across entry points and authentication.
- Hold duration and production allocation rules.
- [Market, currency and timezone rules](PRODUCT.md#open-decisions) and [integration contracts and sessions](ARCHITECTURE.md#approved-service-boundary-and-rest-integration).

## Acceptance criteria

Verify the frontend against deterministic simulations.

- Start from each current entry point. Go back and edit the trip. Valid values survive, the summary updates and no sensitive data appears in URLs.
- Exercise all four service and timing combinations. Switching a scheduled model to on-demand removes the model choice. Capacity changes cannot leave an incompatible selection payable.
- Compare a custom fare with a fixed package. Distinguish each price state and prevent payment on stale terms or silent changes to a confirmed price.
- Exercise guest, Google, email registration, email sign-in and existing sessions. Verify draft retention, conditional OTP and both passenger scenarios, including an airport journey without a flight number.
- Exercise loading, no results, service errors and loss of availability at review. Failed revalidation creates no hold. Expiration blocks use of the old hold.
- Processing, failed, cancelled or expired payments and direct navigation cannot produce a successful confirmation. Successful simulated full payment yields a clearly simulated reference and summary.
- Complete the journey on desktop and mobile in Arabic (RTL), English and French (LTR). Verify keyboard navigation, visible focus, accessible labels and errors, announced status changes and reduced motion. Changing language alone preserves market, currency and timezone.
