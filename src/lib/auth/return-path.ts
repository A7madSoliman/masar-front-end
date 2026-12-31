export const ACCEPT_INVITE_RETURN_TARGET = "/dashboard/accept-invite" as const;

export const ALLOWED_AUTH_RETURN_TARGETS = [
  ACCEPT_INVITE_RETURN_TARGET,
  "/dashboard",
  "/dashboard/trips",
  "/dashboard/expenses",
  "/dashboard/members",
  "/account",
  "/account/bookings",
  "/account/profile",
  "/booking",
] as const;

export type SafeAuthReturnPath = (typeof ALLOWED_AUTH_RETURN_TARGETS)[number];

const ALLOWED_AUTH_RETURN_TARGET_SET = new Set<string>(
  ALLOWED_AUTH_RETURN_TARGETS,
);

const LOCALE_PREFIX_PATTERN = /^\/(?:ar|en|fr)(\/.*)$/;

/**
 * Type guard for already-normalized locale-less internal return targets.
 */
export function isSafeAuthReturnPath(
  value: unknown,
): value is SafeAuthReturnPath {
  return typeof value === "string" && ALLOWED_AUTH_RETURN_TARGET_SET.has(value);
}

/**
 * Builds a locale-prefixed internal return path passed in `?next=...`.
 */
export function buildAuthReturnPath(
  locale: string,
  target: SafeAuthReturnPath,
): string {
  const safeLocale =
    locale === "ar" || locale === "en" || locale === "fr" ? locale : "ar";
  return `/${safeLocale}${target}`;
}

/**
 * Builds the locale-prefixed internal return path passed in `?next=...`
 * when redirecting a logged-out invitee to Sign In or Sign Up.
 */
export function buildInviteReturnPath(locale: string): string {
  return buildAuthReturnPath(locale, ACCEPT_INVITE_RETURN_TARGET);
}

/**
 * Strictly validates `?next=...` against the allowlist of known authenticated
 * internal routes (`/{ar|en|fr}/...`), rejecting external URLs, protocol-relative
 * paths, encoded slashes, backslashes, queries, hashes, trailing slashes, and
 * control characters. Returns the locale-less path for next-intl navigation.
 */
export function sanitizeAuthReturnPath(
  raw: unknown,
): SafeAuthReturnPath | null {
  if (typeof raw !== "string" || raw.length === 0) {
    return null;
  }

  if (
    raw.includes("\\") ||
    raw.includes("?") ||
    raw.includes("#") ||
    raw.includes("//") ||
    raw.includes("%") ||
    /[\u0000-\u001f\u007f\s]/.test(raw)
  ) {
    return null;
  }

  const match = LOCALE_PREFIX_PATTERN.exec(raw);
  if (!match) {
    return null;
  }

  const target = match[1];
  return isSafeAuthReturnPath(target) ? target : null;
}
