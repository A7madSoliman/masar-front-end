export const DEFAULT_SITE_URL = "http://localhost:3000";

/**
 * Validates NEXT_PUBLIC_SITE_URL as a bare http(s) origin without credentials,
 * non-root path, query, or hash. Safely falls back to http://localhost:3000
 * when unset or invalid so local/open-source builds never crash.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) {
    return DEFAULT_SITE_URL;
  }

  const stripped = raw.replace(/\/+$/, "");
  if (!stripped || stripped.includes("?") || stripped.includes("#")) {
    return DEFAULT_SITE_URL;
  }

  try {
    const parsed = new URL(stripped);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      return DEFAULT_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}
