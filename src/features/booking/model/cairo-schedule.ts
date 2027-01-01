import type { Trip } from "./trip";

export const SCHEDULED_AT_PAST_SKEW_MS = 5 * 60 * 1000;
const CAIRO_TIME_ZONE = "Africa/Cairo";

export interface FleetCapacityClass {
  slug: string;
  maxPassengers: number;
  maxLuggage: number;
}

/** Active fleet capacity envelope returned by `GET /api/v1/booking/fleet-capacity`. */
export interface FleetCapacity {
  maxPassengers: number;
  maxLuggage: number;
  classes: readonly FleetCapacityClass[];
}

export type CapacityIssue =
  | "maxPassengersExceeded"
  | "maxLuggageExceeded"
  | "capacityCombination"
  | "fleetUnavailable";

export type TripIssue =
  | "required"
  | "positive"
  | "passengerCount"
  | "count"
  | "hoursTooLong"
  | "locationTooLong"
  | "invalidSchedule"
  | "scheduleInPast"
  | "sameLocation"
  | CapacityIssue;

export interface TripCapacityErrors {
  passengers?: CapacityIssue;
  luggage?: CapacityIssue;
}

/**
 * Mirrors the backend location comparison (BE-010): NFKC, trim, collapsed
 * whitespace, and lowercase.
 */
export function normalizeComparableLocation(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function areLocationsIdentical(
  pickup: string,
  destination: string,
): boolean {
  return (
    normalizeComparableLocation(pickup) ===
    normalizeComparableLocation(destination)
  );
}

/**
 * Evaluates requested passenger and luggage counts against the active fleet
 * capacity envelope:
 * - `undefined` or `null` capacity fails closed and reports `fleetUnavailable`
 *   (missing/stale capacity can never skip Step-1 validation);
 * - an empty active catalog (`classes.length === 0` or `maxPassengers <= 0`)
 *   reports `fleetUnavailable`;
 * - counts above the fleet maximum report `maxPassengersExceeded` /
 *   `maxLuggageExceeded`;
 * - counts within each independent maximum but not fitting any single active
 *   vehicle class together report `capacityCombination`.
 */
export function evaluateTripCapacity(
  passengers: number,
  luggage: number,
  fleet: FleetCapacity | null | undefined,
): TripCapacityErrors {
  if (
    fleet === undefined ||
    fleet === null ||
    fleet.classes.length === 0 ||
    fleet.maxPassengers <= 0
  ) {
    return { passengers: "fleetUnavailable" };
  }

  const issues: TripCapacityErrors = {};
  const passengerExceeded = passengers > fleet.maxPassengers;
  const luggageExceeded = luggage > fleet.maxLuggage;
  if (passengerExceeded) {
    issues.passengers = "maxPassengersExceeded";
  }
  if (luggageExceeded) {
    issues.luggage = "maxLuggageExceeded";
  }
  if (!passengerExceeded && !luggageExceeded) {
    const anyClassFits = fleet.classes.some(
      (item) => item.maxPassengers >= passengers && item.maxLuggage >= luggage,
    );
    if (!anyClassFits) {
      issues.passengers = "capacityCombination";
    }
  }
  return issues;
}

const cairoPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAIRO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function getTimeZoneOffsetMs(utcMs: number): number {
  const parts = cairoPartsFormatter.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  const asUtc = Date.UTC(
    map.year!,
    map.month! - 1,
    map.day!,
    map.hour! === 24 ? 0 : map.hour!,
    map.minute!,
    map.second!,
  );
  return asUtc - utcMs;
}

/**
 * Parses a calendar date (`YYYY-MM-DD`) and 24-hour wall-clock time (`HH:MM`)
 * in the `Africa/Cairo` timezone into an epoch timestamp and explicit offset ISO string.
 */
export function parseCairoSchedule(
  date: string,
  time: string,
): { epochMs: number; iso: string } | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(check.getTime()) ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const wallUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Two-pass resolution handles DST transitions accurately.
  const firstOffset = getTimeZoneOffsetMs(wallUtcMs);
  const firstGuess = wallUtcMs - firstOffset;
  const secondOffset = getTimeZoneOffsetMs(firstGuess);
  const epochMs = wallUtcMs - secondOffset;

  // Reject non-existent spring-forward wall times by round-tripping through Africa/Cairo.
  const verifyOffset = getTimeZoneOffsetMs(epochMs);
  const formatted = cairoPartsFormatter.formatToParts(new Date(epochMs));
  const roundTrip: Record<string, number> = {};
  for (const part of formatted) {
    if (part.type !== "literal") {
      roundTrip[part.type] = Number(part.value);
    }
  }
  const roundTripHour = roundTrip.hour === 24 ? 0 : roundTrip.hour;
  if (
    verifyOffset !== secondOffset ||
    roundTrip.year !== year ||
    roundTrip.month !== month ||
    roundTrip.day !== day ||
    roundTripHour !== hour ||
    roundTrip.minute !== minute
  ) {
    return null;
  }

  const offsetMinutes = Math.round(verifyOffset / 60_000);
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, "0");
  const offsetMins = String(absOffset % 60).padStart(2, "0");
  const pad = (n: number) => String(n).padStart(2, "0");

  return {
    epochMs,
    iso: `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${sign}${offsetHours}:${offsetMins}`,
  };
}

function formatCairoParts(iso: string): Record<string, string> | null {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const map: Record<string, string> = {};
  for (const part of cairoPartsFormatter.formatToParts(parsed)) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }
  return map;
}

export function extractCairoIsoDate(iso: string): string {
  const parts = formatCairoParts(iso);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function extractCairoIsoTime(iso: string): string {
  const parts = formatCairoParts(iso);
  if (!parts) return "";
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${hour}:${parts.minute}`;
}

/** Returns the current calendar date (`YYYY-MM-DD`) in `Africa/Cairo`. */
export function getCairoTodayDate(nowMs: number = Date.now()): string {
  if (!Number.isFinite(nowMs)) return "";
  return extractCairoIsoDate(new Date(nowMs).toISOString());
}

/**
 * Returns tomorrow's calendar date (`YYYY-MM-DD`) in `Africa/Cairo`.
 * Uses UTC calendar arithmetic on the already-resolved Cairo date so DST
 * transitions cannot skip or repeat a day.
 */
export function getDefaultCairoPickupDate(nowMs: number = Date.now()): string {
  const today = getCairoTodayDate(nowMs);
  if (!today) return "";
  const [year, month, day] = today.split("-").map(Number);
  const next = new Date(Date.UTC(year!, month! - 1, day! + 1));
  const nextYear = next.getUTCFullYear();
  const nextMonth = String(next.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(next.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export type Field = Exclude<keyof Trip, "service" | "timing">;

export function activeFields(trip: Trip): Field[] {
  const fields: Field[] = [
    "pickup",
    trip.service === "hourly" ? "hours" : "destination",
  ];
  if (trip.timing === "scheduled") fields.push("date", "time");
  return [...fields, "passengers", "luggage"];
}

/**
 * Validates required trip fields, numeric counts, Cairo schedule validity/past
 * skew, and distinct pickup/dropoff locations without requiring fleet capacity.
 */
export function validateTripCore(
  trip: Trip,
  nowMs: number = Date.now(),
): Partial<Record<Field, TripIssue>> {
  const errors: Partial<Record<Field, TripIssue>> = {};
  for (const field of activeFields(trip)) {
    const value = trip[field].trim();
    if (!value) errors[field] = "required";
    else if (field === "passengers" || field === "luggage") {
      if (
        !/^\d+$/.test(value) ||
        !Number.isSafeInteger(Number(value)) ||
        (field === "passengers" && Number(value) < 1)
      )
        errors[field] = field === "passengers" ? "passengerCount" : "count";
    } else if (
      field === "hours" &&
      (!Number.isFinite(Number(value)) || Number(value) <= 0)
    )
      errors[field] = "positive";
    else if (field === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      errors[field] = "invalidSchedule";
    else if (field === "date") {
      const date = new Date(value + "T00:00:00Z");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      )
        errors[field] = "invalidSchedule";
    }
  }
  if (
    trip.timing === "scheduled" &&
    !errors.date &&
    !errors.time &&
    trip.date.trim() &&
    trip.time.trim()
  ) {
    const parsed = parseCairoSchedule(trip.date, trip.time);
    if (!parsed) {
      errors.date = "invalidSchedule";
    } else if (parsed.epochMs < nowMs - SCHEDULED_AT_PAST_SKEW_MS) {
      errors.time = "scheduleInPast";
    }
  }

  if (
    trip.service === "pointToPoint" &&
    !errors.pickup &&
    !errors.destination &&
    areLocationsIdentical(trip.pickup, trip.destination)
  ) {
    errors.destination = "sameLocation";
  }

  return errors;
}

export function validateTrip(
  trip: Trip,
  nowMs: number = Date.now(),
  fleetCapacity?: FleetCapacity | null,
) {
  const errors = validateTripCore(trip, nowMs);

  if (!errors.passengers && !errors.luggage) {
    const passengers = Number(trip.passengers.trim());
    const luggage = Number(trip.luggage.trim());
    if (Number.isSafeInteger(passengers) && Number.isSafeInteger(luggage)) {
      const capacityIssues = evaluateTripCapacity(
        passengers,
        luggage,
        fleetCapacity,
      );
      if (capacityIssues.passengers) {
        errors.passengers = capacityIssues.passengers;
      }
      if (capacityIssues.luggage) {
        errors.luggage = capacityIssues.luggage;
      }
    }
  }

  return errors;
}
