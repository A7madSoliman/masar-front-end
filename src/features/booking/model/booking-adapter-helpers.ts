import type {
  CreateBookingHoldPayload,
  RevalidateBookingSelectionPayload,
  SearchBookingFleetPayload,
  SearchVehicleClassApiDto,
} from "@/lib/api/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  parseCairoSchedule,
  type Field,
  type TripIssue,
} from "./cairo-schedule";
import type {
  CreateBookingHoldInput,
  RevalidateBookingInput,
} from "./checkout";
import { resolveCustomerContactLocks } from "./identity";
import {
  buildVehicleSearchQuery,
  type VehicleClassId,
  type VehicleQuote,
  type VehicleSearchQuery,
} from "./vehicle-search";

type Labels = AppMessages["deferred"]["booking"]["journey"];

const CLASS_IMAGE_BY_SLUG: Record<VehicleClassId, string> = {
  "executive-sedan": "/images/marketing/cta-luxury-sedan.webp",
  "luxury-sedan": "/images/marketing/pillars-point.webp",
  "executive-suv": "/images/marketing/pillars-corporate.webp",
};

const KNOWN_CLASS_IDS = new Set<VehicleClassId>([
  "executive-sedan",
  "luxury-sedan",
  "executive-suv",
]);

export function normalizeClassId(slug: string): VehicleClassId {
  if (KNOWN_CLASS_IDS.has(slug as VehicleClassId)) {
    return slug as VehicleClassId;
  }
  return "executive-sedan";
}

export function resolveClassImageSrc(slug: string): string {
  const id = normalizeClassId(slug);
  return CLASS_IMAGE_BY_SLUG[id];
}

export function resolveLocalizedClassName(
  vehicleClass: Pick<SearchVehicleClassApiDto, "nameEn" | "nameAr" | "nameFr">,
  locale: AppLocale,
): string {
  if (locale === "ar") return vehicleClass.nameAr || vehicleClass.nameEn;
  if (locale === "fr") return vehicleClass.nameFr || vehicleClass.nameEn;
  return vehicleClass.nameEn;
}

/**
 * Converts calendar date (`YYYY-MM-DD`) and wall-clock time (`HH:MM`)
 * in `Africa/Cairo` into an ISO-8601 datetime string with an explicit offset
 * (`+02:00` winter / `+03:00` summer DST), independent of host/browser `TZ`.
 */
export function toScheduledAtIso(date: string, time: string): string | null {
  return parseCairoSchedule(date, time)?.iso ?? null;
}

export function buildSearchFleetPayload(
  query: VehicleSearchQuery,
): SearchBookingFleetPayload {
  const isHourly = query.service === "hourly";
  const scheduledAt =
    query.timing === "scheduled"
      ? toScheduledAtIso(query.date, query.time)
      : null;

  return {
    service: query.service,
    timing: query.timing,
    pickupLocation: query.pickup.trim(),
    dropoffLocation: isHourly
      ? query.destination.trim() || null
      : query.destination.trim(),
    ...(isHourly ? { hours: Math.max(1, Math.ceil(query.hours ?? 1)) } : {}),
    ...(scheduledAt ? { scheduledAt } : {}),
    passengers: Math.max(1, Math.trunc(query.passengers)),
    luggage: Math.max(0, Math.trunc(query.luggage)),
    ...(!isHourly && query.packageId ? { packageId: query.packageId } : {}),
  };
}

function getExpectedFareCents(quote: VehicleQuote): number {
  if (
    typeof quote.fareCents === "number" &&
    Number.isInteger(quote.fareCents)
  ) {
    return quote.fareCents;
  }
  return Math.max(1, Math.round(quote.amount * 100));
}

export function buildRevalidatePayload(
  input: RevalidateBookingInput,
): RevalidateBookingSelectionPayload {
  const query = buildVehicleSearchQuery(input.trip, input.packageId);
  const base = buildSearchFleetPayload(query);
  return {
    ...base,
    vehicleClassId: input.vehicle.classId,
    ...(input.trip.timing === "scheduled" && input.vehicle.kind === "model"
      ? { vehicleModelId: input.vehicle.modelId }
      : {}),
    expectedFareCents: getExpectedFareCents(input.quote),
  };
}

export function buildCreateHoldPayload(
  input: CreateBookingHoldInput,
): CreateBookingHoldPayload {
  const query = buildVehicleSearchQuery(input.trip, input.packageId);
  const base = buildSearchFleetPayload(query);
  const scope =
    input.scope === "corporate" && input.organizationId
      ? "corporate"
      : "personal";
  const expectedFareCents =
    typeof input.quote.fareCents === "number" &&
    Number.isInteger(input.quote.fareCents)
      ? input.quote.fareCents
      : Math.max(1, Math.round(input.expectedTotal * 100));

  // Signed-in customers always submit their locked account contact fields;
  // unlocked fields (e.g. phone-less Google accounts) and guest checkouts use
  // the validated details entered in the form.
  const locks = resolveCustomerContactLocks(input.access);
  const contactName =
    locks.nameLocked && locks.lockedName
      ? locks.lockedName
      : input.details.name;
  const contactEmail =
    locks.emailLocked && locks.lockedEmail
      ? locks.lockedEmail
      : input.details.email;
  const contactPhone =
    locks.phoneLocked && locks.lockedPhone
      ? locks.lockedPhone
      : input.details.phone;
  const passengerName = input.details.other
    ? input.details.passengerName.trim()
    : contactName.trim();
  const passengerPhone =
    input.details.other && input.details.passengerPhone.trim()
      ? input.details.passengerPhone.trim()
      : null;
  const flightNumber =
    input.details.airport && input.details.flight.trim()
      ? input.details.flight.trim()
      : null;

  return {
    ...base,
    vehicleClassId: input.vehicle.classId,
    ...(input.trip.timing === "scheduled" && input.vehicle.kind === "model"
      ? { vehicleModelId: input.vehicle.modelId }
      : {}),
    expectedFareCents,
    scope,
    ...(scope === "corporate" && input.organizationId
      ? { organizationId: input.organizationId }
      : {}),
    contactName: contactName.trim(),
    contactEmail: contactEmail.trim().toLowerCase(),
    contactPhone: contactPhone.trim(),
    passengerName,
    passengerPhone,
    isAirportPickup: input.details.airport,
    flightNumber,
  };
}

export const UNAVAILABLE_ERROR_CODES = new Set([
  "VEHICLE_UNAVAILABLE",
  "VEHICLE_CLASS_NOT_FOUND",
  "VEHICLE_CLASS_INACTIVE",
  "VEHICLE_MODEL_NOT_FOUND",
  "VEHICLE_MODEL_CLASS_MISMATCH",
  "VEHICLE_MODEL_UNAVAILABLE",
  "CAPACITY_EXCEEDED",
]);

export const TERMINAL_RELEASE_ERROR_CODES = new Set([
  "HOLD_NOT_FOUND",
  "HOLD_RELEASED",
  "HOLD_EXPIRED",
  "HOLD_ALREADY_CONSUMED",
]);

/**
 * Maps backend booking-search validation field keys onto Step 1 trip fields
 * using only existing localized trip issues. Unsupported fields are ignored
 * so the vehicle step can keep showing its own error/retry state.
 */
export function mapTripFieldErrors(
  fieldErrors: Record<string, string[] | undefined> | undefined,
): Partial<Record<Field, TripIssue>> {
  const mapped: Partial<Record<Field, TripIssue>> = {};
  if (!fieldErrors) {
    return mapped;
  }
  const messageFor = (...keys: string[]) =>
    keys
      .flatMap((key) => fieldErrors[key] ?? [])
      .join(" ")
      .toLowerCase();
  const set = (field: Field, issue: TripIssue) => {
    if (!mapped[field]) {
      mapped[field] = issue;
    }
  };

  const pickup = messageFor("pickupLocation");
  if (pickup) {
    if (/required/.test(pickup)) {
      set("pickup", "required");
    } else if (/too long/.test(pickup)) {
      set("pickup", "locationTooLong");
    }
  }

  const dropoff = messageFor("dropoffLocation");
  if (dropoff) {
    if (/different/.test(dropoff)) {
      set("destination", "sameLocation");
    } else if (/required/.test(dropoff)) {
      set("destination", "required");
    } else if (/too long/.test(dropoff)) {
      set("destination", "locationTooLong");
    }
  }

  const hours = messageFor("hours");
  if (hours) {
    if (/cannot exceed|too long/.test(hours)) {
      set("hours", "hoursTooLong");
    } else if (
      /at least|greater than zero|positive|whole number|invalid/.test(hours)
    ) {
      set("hours", "positive");
    } else if (/only allowed|not allowed/.test(hours)) {
      set("hours", "positive");
    }
  }

  const schedule = messageFor("scheduledAt");
  if (schedule) {
    if (/past/.test(schedule)) {
      set("time", "scheduleInPast");
    } else if (/required/.test(schedule)) {
      set("date", "required");
    } else {
      set("date", "invalidSchedule");
    }
  }

  const passengers = messageFor("passengers");
  if (passengers) {
    if (/at least 1|whole number|integer/.test(passengers)) {
      set("passengers", "passengerCount");
    } else if (/cannot exceed|too long/.test(passengers)) {
      set("passengers", "maxPassengersExceeded");
    }
  }

  const luggage = messageFor("luggage");
  if (luggage) {
    if (/negative|whole number|integer/.test(luggage)) {
      set("luggage", "count");
    } else if (/cannot exceed|too long/.test(luggage)) {
      set("luggage", "maxLuggageExceeded");
    }
  }

  return mapped;
}

export function mapCardLast4FieldError(
  fieldErrors: Record<string, string[] | undefined> | null | undefined,
  labels: Labels,
): string | null {
  const messages = [
    ...(fieldErrors?.["paymentMethod.last4"] ?? []),
    ...(fieldErrors?.last4 ?? []),
  ];
  return messages.length > 0 ? labels.errors.cardLast4Invalid : null;
}

export function mapBookingErrorCode(
  code: string | undefined | null,
  labels: Labels,
): string {
  switch (code) {
    case "HOLD_EXPIRED":
      return labels.errors.holdExpired;
    case "HOLD_NOT_FOUND":
    case "HOLD_FORBIDDEN":
      return labels.errors.holdNotFound;
    case "HOLD_RELEASED":
      return labels.errors.holdReleased;
    case "PAYMENT_IN_PROGRESS":
      return labels.errors.paymentInProgress;
    case "PAYMENT_GATEWAY_UNAVAILABLE":
      return labels.errors.paymentGatewayUnavailable;
    case "PAYMENT_RECONCILIATION_PENDING":
      return labels.errors.paymentReconciliationPending;
    case "CHECKOUT_REFERENCE_EXHAUSTED":
      return labels.errors.checkoutReferenceExhausted;
    case "TOO_MANY_ACTIVE_HOLDS":
      return labels.errors.tooManyActiveHolds;
    case "SCHEDULED_AT_IN_PAST":
      return labels.errors.scheduledAtInPast;
    case "VEHICLE_UNAVAILABLE":
      return labels.errors.vehicleUnavailable;
    case "PACKAGE_NOT_FOUND":
    case "PACKAGE_INACTIVE":
      return labels.errors.packageUnavailable;
    case "VALIDATION_ERROR":
      return labels.errors.validationError;
    case "PAYMENT_FAILED":
      return labels.errors.paymentFailed;
    case "PAYMENT_CANCELLED":
      return labels.errors.paymentCancelled;
    case "CORPORATE_MEMBERSHIP_REQUIRED":
      return labels.errors.corporateMembershipRequired;
    case "HOLD_ALREADY_CONSUMED":
      return labels.errors.holdAlreadyConsumed;
    case "IDEMPOTENCY_CONFLICT":
      return labels.errors.idempotencyConflict;
    case "MODEL_NOT_ALLOWED_FOR_ON_DEMAND":
      return labels.errors.modelNotAllowed;
    case "RATE_LIMIT_EXCEEDED":
      return labels.errors.rateLimited;
    case "NETWORK_ERROR":
      return labels.errors.networkError;
    default:
      return labels.errors.generic;
  }
}
