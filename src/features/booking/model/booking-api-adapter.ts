import {
  createBookingHold,
  releaseBookingHold,
  revalidateBookingSelection,
  searchBookingFleet,
  submitBookingPayment,
  type CreateBookingHoldPayload,
  type RevalidateBookingSelectionPayload,
  type SearchBookingFleetPayload,
  type SearchVehicleClassApiDto,
} from "@/lib/api/booking";
import { ApiClientError } from "@/lib/api/client";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  BookingHoldRejectedError,
  type BookingHold,
  type ConfirmedBooking,
  type CreateBookingHoldInput,
  type RevalidateBookingInput,
  type RevalidationResult,
  type SimulatedPaymentResult,
  type SubmitSimulatedPaymentInput,
} from "./checkout";
import {
  buildVehicleSearchQuery,
  type SimulatedVehicleClass,
  type VehicleClassId,
  type VehicleQuote,
  type VehicleSearchQuery,
  type VehicleSearchResult,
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

function normalizeClassId(slug: string): VehicleClassId {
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
 * Converts local calendar date (`YYYY-MM-DD`) and wall-clock time (`HH:MM`)
 * into an ISO-8601 datetime string with an explicit timezone offset (`±HH:MM`)
 * matching the backend Zod `datetime({ offset: true })` contract.
 */
export function toScheduledAtIso(date: string, time: string): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!dateMatch || !timeMatch) {
    return null;
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);

  const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(localDate.getTime()) ||
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day
  ) {
    return null;
  }

  const offsetMinutes = -localDate.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, "0");
  const offsetMins = String(absOffset % 60).padStart(2, "0");

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${year}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(minutes)}:00${sign}${offsetHours}:${offsetMins}`;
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

function buildRevalidatePayload(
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

function buildCreateHoldPayload(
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

  const passengerName = input.details.other
    ? input.details.passengerName.trim()
    : input.details.name.trim();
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
    contactName: input.details.name.trim(),
    contactEmail: input.details.email.trim().toLowerCase(),
    contactPhone: input.details.phone.trim(),
    passengerName,
    passengerPhone,
    isAirportPickup: input.details.airport,
    flightNumber,
  };
}

export async function searchBookingVehiclesLive(
  query: VehicleSearchQuery,
  locale: AppLocale,
  signal?: AbortSignal,
): Promise<VehicleSearchResult> {
  try {
    const response = await searchBookingFleet(
      buildSearchFleetPayload(query),
      signal,
    );

    if (response.resultStatus === "empty") {
      return {
        status: "empty",
        reason: response.emptyReason ?? "availability",
      };
    }

    const classes: SimulatedVehicleClass[] = response.classes.map((item) => {
      const classId = normalizeClassId(item.slug);
      return {
        id: classId,
        imageSrc: resolveClassImageSrc(item.slug),
        maxPassengers: item.maxPassengers,
        maxLuggage: item.maxLuggage,
        available: item.available,
        availableUnits: item.availableUnits,
        eligibleForCapacity: item.eligibleForCapacity,
        localizedName: resolveLocalizedClassName(item, locale),
        amount: item.fareCents / 100,
        fareCents: item.fareCents,
        currency: "USD",
        pricingKind: item.pricingKind,
        models: item.models.map((model) => ({
          id: model.slug,
          name: model.displayName,
          available: model.available,
          amount: model.fareCents / 100,
          fareCents: model.fareCents,
        })),
      };
    });

    return {
      status: "ready",
      pricingKind: response.pricingKind,
      currency: "USD",
      classes,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    const errorCode =
      error instanceof ApiClientError ? error.code : "NETWORK_ERROR";
    return {
      status: "error",
      code: "SERVICE_UNAVAILABLE",
      errorCode,
    };
  }
}

export async function revalidateBookingLive(
  input: RevalidateBookingInput,
  signal?: AbortSignal,
): Promise<RevalidationResult> {
  try {
    const response = await revalidateBookingSelection(
      buildRevalidatePayload(input),
      signal,
    );

    const updatedQuote: VehicleQuote = {
      classId: normalizeClassId(response.vehicleClass.slug),
      className: response.vehicleClass.nameEn,
      ...(response.vehicleModel
        ? {
            modelId: response.vehicleModel.slug,
            modelName: response.vehicleModel.displayName,
          }
        : {}),
      amount: response.fareCents / 100,
      fareCents: response.fareCents,
      currency: "USD",
      pricingKind: response.pricingKind,
    };

    if (response.priceChanged) {
      return {
        status: "priceChanged",
        previousQuote: input.quote,
        updatedQuote,
      };
    }

    return { status: "valid", quote: updatedQuote };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    if (error instanceof ApiClientError) {
      if (
        error.statusCode === 404 ||
        error.statusCode === 409 ||
        error.statusCode === 422
      ) {
        return { status: "unavailable" };
      }
      return { status: "error", errorCode: error.code };
    }
    return { status: "error", errorCode: "NETWORK_ERROR" };
  }
}

export async function createBookingHoldLive(
  input: CreateBookingHoldInput,
): Promise<BookingHold> {
  try {
    const response = await createBookingHold(buildCreateHoldPayload(input));
    const { hold, guestHoldToken } = response;
    const expiresAtMs = Date.parse(hold.expiresAt);

    return {
      holdId: hold.id,
      quote: {
        classId: normalizeClassId(hold.vehicleClass.slug),
        className: hold.vehicleClass.nameEn,
        ...(hold.vehicleModel
          ? {
              modelId: hold.vehicleModel.slug,
              modelName: hold.vehicleModel.displayName,
            }
          : {}),
        amount: hold.quotedFareCents / 100,
        fareCents: hold.quotedFareCents,
        currency: "USD",
        pricingKind: hold.pricingKind,
      },
      expiresAt: Number.isNaN(expiresAtMs)
        ? Date.now() + hold.expiresInMs
        : expiresAtMs,
      guestHoldToken,
      quotedFareCents: hold.quotedFareCents,
      scope: hold.scope,
      organizationId: hold.organizationId,
    };
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (error.code === "FARE_CHANGED") {
        const revalidated = await revalidateBookingLive(input);
        if (revalidated.status === "priceChanged") {
          throw new BookingHoldRejectedError(revalidated);
        }
        if (revalidated.status === "unavailable") {
          throw new BookingHoldRejectedError({ status: "unavailable" });
        }
        throw new BookingHoldRejectedError({
          status: "error",
          errorCode: error.code,
        });
      }
      if (
        error.code === "VEHICLE_UNAVAILABLE" ||
        error.code === "VEHICLE_CLASS_INACTIVE" ||
        error.code === "VEHICLE_MODEL_UNAVAILABLE" ||
        error.statusCode === 404
      ) {
        throw new BookingHoldRejectedError({ status: "unavailable" });
      }
      throw new BookingHoldRejectedError({
        status: "error",
        errorCode: error.code,
      });
    }
    throw new BookingHoldRejectedError({
      status: "error",
      errorCode: "NETWORK_ERROR",
    });
  }
}

export async function releaseBookingHoldLive(
  holdId: string,
  guestHoldToken?: string | null,
  options?: { keepalive?: boolean },
): Promise<void> {
  try {
    await releaseBookingHold(holdId, guestHoldToken, options);
  } catch {
    // Releasing an already-expired, consumed, or unreachable hold must never block UI navigation.
  }
}

function isoDatePart(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isoTimePart(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export async function submitBookingPaymentLive(
  input: SubmitSimulatedPaymentInput,
): Promise<SimulatedPaymentResult> {
  try {
    const response = await submitBookingPayment(
      {
        holdId: input.holdId,
        ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
        simulateOutcome: input.outcome,
      },
      {
        idempotencyKey: input.idempotencyKey,
        guestHoldToken: input.guestHoldToken,
      },
    );

    const { trip, payment, receipt } = response;
    const isOther =
      Boolean(trip.passengerPhone) ||
      trip.passengerName.trim().toLowerCase() !==
        trip.contactName.trim().toLowerCase();
    const classId = normalizeClassId(trip.vehicleClassSlug);
    const organizationName =
      typeof receipt.snapshot.organizationName === "string"
        ? receipt.snapshot.organizationName
        : null;

    const booking: ConfirmedBooking = {
      bookingReference: response.bookingReference,
      receiptReference: receipt.receiptReference,
      confirmedAt: response.confirmedAt,
      trip: {
        service: trip.service,
        timing: trip.timing,
        pickup: trip.pickupLocation,
        destination: trip.dropoffLocation ?? "",
        hours: trip.hours != null ? String(trip.hours) : "",
        date: trip.timing === "scheduled" ? isoDatePart(trip.scheduledAt) : "",
        time: trip.timing === "scheduled" ? isoTimePart(trip.scheduledAt) : "",
        passengers: "1",
        luggage: "0",
      },
      ...(trip.packageId
        ? {
            packageId: trip.packageId as ConfirmedBooking["packageId"],
          }
        : {}),
      vehicle: trip.vehicleModel
        ? {
            kind: "model",
            classId,
            modelId: trip.vehicleModel,
          }
        : {
            kind: "class",
            classId,
          },
      passenger: {
        name: trip.contactName,
        phone: trip.contactPhone,
        email: trip.contactEmail,
        other: isOther,
        passengerName: isOther ? trip.passengerName : "",
        passengerPhone: isOther ? (trip.passengerPhone ?? "") : "",
        airport: trip.isAirportPickup,
        flight: trip.flightNumber ?? "",
      },
      quote: {
        classId,
        className: trip.vehicleClassName,
        ...(trip.vehicleModel ? { modelName: trip.vehicleModel } : {}),
        amount: trip.fareCents / 100,
        fareCents: trip.fareCents,
        currency: "USD",
        pricingKind: trip.pricingKind,
      },
      fareCents: trip.fareCents,
      scope: trip.scope,
      organizationName,
      cardBrand: payment.card?.brand ?? null,
      cardLast4: payment.card?.last4 ?? null,
      paymentStatus: "paid",
    };

    return { status: "paid", booking };
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (error.statusCode === 410 || error.code === "HOLD_EXPIRED") {
        return { status: "expired" };
      }
      if (error.code === "PAYMENT_CANCELLED") {
        return { status: "cancelled", errorCode: error.code };
      }
      return {
        status: "failed",
        errorCode: error.code,
        isNetworkError: error.isNetworkError,
      };
    }
    return {
      status: "failed",
      errorCode: "NETWORK_ERROR",
      isNetworkError: true,
    };
  }
}

export function mapBookingErrorCode(
  code: string | undefined | null,
  labels: Labels,
): string {
  switch (code) {
    case "HOLD_EXPIRED":
      return labels.errors.holdExpired;
    case "PAYMENT_FAILED":
      return labels.errors.paymentFailed;
    case "PAYMENT_CANCELLED":
      return labels.errors.paymentCancelled;
    case "CORPORATE_MEMBERSHIP_REQUIRED":
      return labels.errors.corporateMembershipRequired;
    case "HOLD_FORBIDDEN":
      return labels.errors.holdForbidden;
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
