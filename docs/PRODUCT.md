# MASAR product

## Approved vision and scope

MASAR (مَسَار) provides premium mobility and executive chauffeur services for individual and corporate customers. The initial markets are Egypt and France.

Customers book private chauffeur services with MASAR. MASAR manages the providers who fulfill trips and assigns vehicles. Customers never choose a provider. Comprehensive tourism services are outside the product scope.

The [booking requirements](BOOKING.md) govern the shared customer journey. See the [roadmap](ROADMAP.md) for delivery order.

Preserve the existing design direction while improving usability, accessibility, responsiveness and motion. The [engineering constitution](CONSTITUTION.md) governs material changes.

## Approved language experience

- Default to Arabic for first-time visitors. Persist the visitor's language choice for subsequent visits.
- Provide complete English and French support across the product.
- Preserve right-to-left layout and reading order for Arabic and left-to-right behavior for English and French.
- Treat language, market, currency and timezone as separate concerns. A language choice alone cannot determine the other three.

## Approved homepage package preview

The six executive mobility packages display a static USD 120 preview formatted for the visitor’s language. This amount does not determine live fares or market currency. The cards link to the localized booking preview.

## Approved future modules

These modules are outside MASAR-008. Their delivery dates remain open.

- **Personal account** — Give customers lightweight access to personal bookings, profile information, receipts and account security.
- **Corporate dashboard** — Scope accounts and access to organization membership. Enforce authorization within and across organizations. Reuse the booking engine with full online payment and monthly expense statements. Corporate postpaid credit billing is excluded. **Proposed** initial roles are Corporate Admin and Employee, with invitations for employee onboarding.
- **Platform admin** — Provide a separate interface for operations, bookings, customers, organizations, providers, vehicle inventory, pricing, packages and payment oversight. Corporate administration grants no platform privileges. Require server-side authorization, least privilege, protected administrative account provisioning and auditable actions. **Open** details include administrative workflows and permissions.

## Open decisions

Market-specific business rules, currency selection and timezone handling remain open. Resolve them when the relevant work requires them.
