export const ACCEPT_INVITE_RETURN_TARGET = "/dashboard/accept-invite" as const;
export type SafeAuthReturnPath = typeof ACCEPT_INVITE_RETURN_TARGET;

const ALLOWED_INVITE_RETURN_PATTERN =
  /^\/(?:ar|en|fr)\/dashboard\/accept-invite$/;

/**
 * Builds the locale-prefixed internal return path passed in `?next=...`
 * when redirecting a logged-out invitee to Sign In or Sign Up.
 */
export function buildInviteReturnPath(locale: string): string {
  const safeLocale =
    locale === "ar" || locale === "en" || locale === "fr" ? locale : "ar";
  return `/${safeLocale}${ACCEPT_INVITE_RETURN_TARGET}`;
}

/**
 * Strictly validates `?next=...` against the single approved invite return
 * target (`^/(ar|en|fr)/dashboard/accept-invite$`), rejecting external URLs,
 * protocol-relative paths, encoded slashes, backslashes, queries, hashes, and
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

  if (!ALLOWED_INVITE_RETURN_PATTERN.test(raw)) {
    return null;
  }

  return ACCEPT_INVITE_RETURN_TARGET;
}
