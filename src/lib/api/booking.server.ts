import { resolveBackendInternalUrl } from "@/lib/config/backend-proxy";
import {
  isValidBookingFleetCapacity,
  type BookingFleetCapacityApiDto,
} from "./booking";

const SERVER_FLEET_CAPACITY_TIMEOUT_MS = 3000;
const DEFAULT_DEV_BACKEND_ORIGIN = "http://localhost:4000";

function resolveFleetCapacityBackendOrigin(): string | null {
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
 * Server-side loader for the public active fleet capacity envelope.
 * Relies on the enclosing route segment's ISR `revalidate` setting (never sets
 * `cache: "no-store"`). Returns `null` when the backend origin is unset,
 * unreachable, times out, or returns invalid data so Step 1 degrades
 * gracefully and leaves live `/booking/search` + backend validation
 * authoritative.
 */
export async function fetchBookingFleetCapacityServer(): Promise<BookingFleetCapacityApiDto | null> {
  const origin = resolveFleetCapacityBackendOrigin();
  if (!origin) {
    return null;
  }

  try {
    const response = await fetch(`${origin}/api/v1/booking/fleet-capacity`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(SERVER_FLEET_CAPACITY_TIMEOUT_MS),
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
    if (!isValidBookingFleetCapacity(data)) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}
