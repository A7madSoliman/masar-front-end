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
8. [Booking system](BOOKING.md) — in progress (**MASAR-008**, simulated services planned).
9. Authentication — separate from the simulated booking gateway.
10. Corporate dashboard.
11. Quality and optimization.
12. Portfolio and delivery.
13. Backend development and integration.

Apply the [engineering standards](CONSTITUTION.md) at every milestone. Testing infrastructure and focused optimization have dedicated milestones, while quality, accessibility, security and testing remain part of each change.

## Proposed MASAR-008 sequence

- **MASAR-008A** — **Implemented** — [Requirements and booking foundation](BOOKING.md). The interactive preview stops before vehicle selection.
- **MASAR-008B** — Connect trip search, package entry and vehicle selection.
- **MASAR-008C** — Add conditional authentication, guest access and passenger and booking contact details.
- **MASAR-008D** — Complete review, holds, simulated checkout and confirmation. Verify the [acceptance criteria](BOOKING.md#acceptance-criteria) across the journey.

**Open** — Placement of the [personal account and platform admin milestones](PRODUCT.md#approved-future-modules) in the wider sequence.
