import type { Service, Trip } from "./trip";

export const PACKAGE_IDS = [
  "pyramids",
  "coast",
  "settlement",
  "alexandria",
  "october",
  "ramses",
] as const;

export type PackageId = string;

export interface SearchHandoff {
  kind: "search";
  trip: Partial<
    Pick<Trip, "service" | "pickup" | "destination" | "hours" | "date" | "time">
  >;
}

export interface PackageHandoff {
  kind: "package";
  packageId: PackageId;
}

/**
 * Non-PII corporate entry context. The organization is carried in memory only;
 * it is never serialized into URLs or Web Storage.
 */
export interface CorporateHandoff {
  kind: "corporate";
  organizationId: string;
  organizationName: string;
}

export type BookingHandoff = SearchHandoff | PackageHandoff | CorporateHandoff;

let pendingHandoff: BookingHandoff | null = null;

/**
 * Stages a one-shot in-memory booking handoff for client-side navigation into `/booking`.
 * Never persists to URLs, localStorage, or sessionStorage.
 */
export function stageBookingHandoff(handoff: BookingHandoff): void {
  pendingHandoff = handoff;
}

/**
 * Returns `true` when an in-memory booking handoff is waiting to be consumed.
 */
export function hasPendingBookingHandoff(): boolean {
  return pendingHandoff !== null;
}

/**
 * Consumes and clears any staged in-memory booking handoff.
 */
export function consumeBookingHandoff(): BookingHandoff | null {
  const handoff = pendingHandoff;
  pendingHandoff = null;
  return handoff;
}

/**
 * Drops any staged corporate entry context, for example when signing out.
 */
export function clearBookingHandoff(): void {
  pendingHandoff = null;
}

/**
 * Extracts a valid positive hour count from user input (e.g. "6" or "6 hours"),
 * returning an empty string when no valid positive number is present.
 */
export function parseValidHours(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const match = /^(\d+(?:\.\d+)?)\b/.exec(trimmed);
  if (!match) return "";
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric) || numeric <= 0) return "";
  return match[1] ?? "";
}

/**
 * Validates and normalizes homepage search bar fields before staging a handoff.
 * Placeholder text must never be passed as input.
 */
export function buildSearchHandoff(input: {
  service: Service;
  pickup: string;
  destination: string;
  hours: string;
  date: string;
  time: string;
}): SearchHandoff {
  const trip: SearchHandoff["trip"] = {
    service: input.service,
  };

  const pickup = input.pickup.trim();
  if (pickup) trip.pickup = pickup;

  if (input.service === "hourly") {
    const hours = parseValidHours(input.hours);
    if (hours) trip.hours = hours;
  } else {
    const destination = input.destination.trim();
    if (destination) trip.destination = destination;
  }

  const date = input.date.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === date
    ) {
      trip.date = date;
    }
  }

  const time = input.time.trim();
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    trip.time = time;
  }

  return { kind: "search", trip };
}
