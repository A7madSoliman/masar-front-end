import { resolveBackendInternalUrl } from "@/lib/config/backend-proxy";
import {
  isValidPublicPackagesResponse,
  type PublicPackagesResponse,
} from "./packages";

const SERVER_PACKAGES_TIMEOUT_MS = 3000;
const DEFAULT_DEV_BACKEND_ORIGIN = "http://localhost:4000";

function resolvePackagesBackendOrigin(): string | null {
  try {
    const configured = resolveBackendInternalUrl(
      process.env.BACKEND_INTERNAL_URL,
    );
    if (configured) {
      return configured;
    }
  } catch {
    return null;
  }

  if (process.env.NODE_ENV !== "production") {
    return DEFAULT_DEV_BACKEND_ORIGIN;
  }

  return null;
}

/**
 * Server-side loader for public active mobility packages.
 * Relies on the enclosing route segment's ISR `revalidate` setting (never sets `cache: "no-store"`).
 * Returns `null` when the backend origin is unset, unreachable, times out, or returns invalid data
 * so the marketing homepage can degrade safely without stale hardcoded prices.
 */
export async function fetchPublicPackagesServer(): Promise<PublicPackagesResponse | null> {
  const origin = resolvePackagesBackendOrigin();
  if (!origin) {
    return null;
  }

  try {
    const response = await fetch(`${origin}/api/v1/packages`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(SERVER_PACKAGES_TIMEOUT_MS),
    });

    if (!response.ok) {
      return null;
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      (payload as Record<string, unknown>).status !== "success"
    ) {
      return null;
    }

    const data = (payload as Record<string, unknown>).data;
    if (!isValidPublicPackagesResponse(data)) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}
