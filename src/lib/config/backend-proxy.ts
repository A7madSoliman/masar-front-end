export interface SecurityHeaderEntry {
  key: string;
  value: string;
}

export interface BackendRewriteEntry {
  source: string;
  destination: string;
}

const BASELINE_SECURITY_HEADERS: readonly SecurityHeaderEntry[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

export const HSTS_HEADER: SecurityHeaderEntry = {
  key: "Strict-Transport-Security",
  value: "max-age=63072000; includeSubDomains",
};

/**
 * Validates server-only BACKEND_INTERNAL_URL as a bare http(s) origin.
 * Returns null when unset/blank and throws on malformed non-empty values so
 * misconfigured production builds fail fast.
 */
export function resolveBackendInternalUrl(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }

  const stripped = trimmed.replace(/\/+$/, "");
  if (!stripped || stripped.includes("?") || stripped.includes("#")) {
    throw new Error(
      `Invalid BACKEND_INTERNAL_URL "${trimmed}": expected a bare http(s) origin without path, query, or hash.`,
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(stripped);
  } catch {
    throw new Error(
      `Invalid BACKEND_INTERNAL_URL "${trimmed}": expected a valid http(s) origin.`,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Invalid BACKEND_INTERNAL_URL "${trimmed}": protocol must be http: or https:.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new Error(
      `Invalid BACKEND_INTERNAL_URL "${trimmed}": credentials are not allowed.`,
    );
  }

  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new Error(
      `Invalid BACKEND_INTERNAL_URL "${trimmed}": expected a bare origin without path, query, or hash.`,
    );
  }

  return parsed.origin;
}

export function buildBackendRewrites(
  baseUrl: string | null,
): BackendRewriteEntry[] {
  if (!baseUrl) {
    return [];
  }

  const origin = resolveBackendInternalUrl(baseUrl);
  if (!origin) {
    return [];
  }

  return [
    {
      source: "/api/:path*",
      destination: `${origin}/api/:path*`,
    },
    {
      source: "/health",
      destination: `${origin}/health`,
    },
    {
      source: "/ready",
      destination: `${origin}/ready`,
    },
  ];
}

export function buildSecurityHeaders({
  production,
}: {
  production: boolean;
}): SecurityHeaderEntry[] {
  return production
    ? [...BASELINE_SECURITY_HEADERS, HSTS_HEADER]
    : [...BASELINE_SECURITY_HEADERS];
}
