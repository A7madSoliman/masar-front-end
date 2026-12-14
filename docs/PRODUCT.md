# MASAR product

## Approved vision and scope

MASAR (مَسَار) provides premium mobility and executive chauffeur services for individual and corporate customers. The initial markets are Egypt and France.

The goal is a complete, portfolio-quality experience across the public marketing website, booking system, authentication and corporate dashboard.

Preserve the existing design direction while improving usability, accessibility, responsiveness and motion. The [engineering constitution](CONSTITUTION.md) governs material changes.

## Approved language experience

- Default to Arabic for first-time visitors. Persist the visitor's language choice for subsequent visits.
- Provide complete English and French support across the product.
- Preserve right-to-left layout and reading order for Arabic and left-to-right behavior for English and French.
- Treat language, market, currency and timezone as separate concerns. A language choice alone cannot determine the other three.

## Approved homepage package preview

The six executive mobility packages display a static USD 120 preview formatted for the visitor’s language. This amount does not determine live fares or market currency. The cards link to the localized booking preview.

## Open decisions

Market-specific business rules, currency selection and timezone handling remain open. Resolve them when the relevant work requires them.
