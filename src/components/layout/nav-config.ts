export type MarketingNavKey =
  | "home"
  | "about"
  | "booking"
  | "services"
  | "corporate"
  | "experience"
  | "contact";

export type MarketingRoutePath =
  | "/"
  | "/about"
  | "/booking"
  | "/services"
  | "/corporate"
  | "/experience"
  | "/contact"
  | "/terms"
  | "/privacy"
  | "/login";

export interface NavLinkItem {
  key: MarketingNavKey;
  href: MarketingRoutePath;
  label: string;
}

export const PRIMARY_NAV_ITEMS: ReadonlyArray<{
  key: MarketingNavKey;
  href: MarketingRoutePath;
}> = [
  { key: "home", href: "/" },
  { key: "about", href: "/about" },
  { key: "booking", href: "/booking" },
  { key: "services", href: "/services" },
  { key: "corporate", href: "/corporate" },
  { key: "experience", href: "/experience" },
  { key: "contact", href: "/contact" },
];

export const FOOTER_COMPANY_ITEMS: ReadonlyArray<{
  key: "home" | "about" | "booking" | "contact";
  href: MarketingRoutePath;
}> = [
  { key: "home", href: "/" },
  { key: "about", href: "/about" },
  { key: "booking", href: "/booking" },
  { key: "contact", href: "/contact" },
];

export const FOOTER_DESTINATION_KEYS = [
  "cairo",
  "giza",
  "alexandria",
  "luxor",
  "aswan",
] as const;
