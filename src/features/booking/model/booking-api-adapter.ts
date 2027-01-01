import {
  createBookingHold,
  getBookingHold,
  releaseBookingHold,
  revalidateBookingSelection,
  searchBookingFleet,
  submitBookingPayment,
  type BookingHoldApiDto,
} from "@/lib/api/booking";
import { ApiClientError } from "@/lib/api/client";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  buildCreateHoldPayload,
  buildRevalidatePayload,
  buildSearchFleetPayload,
  normalizeClassId,
  resolveClassImageSrc,
  resolveLocalizedClassName,
  TERMINAL_RELEASE_ERROR_CODES,
  UNAVAILABLE_ERROR_CODES,
} from "./booking-adapter-helpers";
import { extractCairoIsoDate, extractCairoIsoTime } from "./cairo-schedule";
import {
  BookingHoldRejectedError,
  type BookingHold,
  type ConfirmedBooking,
  type CreateBookingHoldInput,
  type ReleaseBookingHoldResult,
  type RestoredHoldSnapshot,
  type RestoreBookingHoldResult,
  type RevalidateBookingInput,
  type RevalidationResult,
  type SimulatedPaymentResult,
  type SubmitSimulatedPaymentInput,
  type SyncedBookingHold,
} from "./checkout";
import {
  type SimulatedVehicleClass,
  type VehicleQuote,
  type VehicleSearchQuery,
  type VehicleSearchResult,
} from "./vehicle-search";
import { isPaymentSimulationEnabled } from "./payment-simulation";

export {
  buildCreateHoldPayload,
  buildRevalidatePayload,
  buildSearchFleetPayload,
  mapBookingErrorCode,
  mapTripFieldErrors,
  normalizeClassId,
  resolveClassImageSrc,
  resolveLocalizedClassName,
  TERMINAL_RELEASE_ERROR_CODES,
  toScheduledAtIso,
  UNAVAILABLE_ERROR_CODES,
} from "./booking-adapter-helpers";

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
      const currency = (item.currency || response.currency || "USD").trim();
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
        currency,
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
      currency: (response.currency || "USD").trim(),
      classes,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    const errorCode =
      error instanceof ApiClientError ? error.code : "NETWORK_ERROR";
    const fieldErrors =
      error instanceof ApiClientError ? error.fieldErrors : undefined;
    return {
      status: "error",
      code: "SERVICE_UNAVAILABLE",
      errorCode,
      ...(fieldErrors ? { fieldErrors } : {}),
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
      currency: (response.currency || "USD").trim(),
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
      if (UNAVAILABLE_ERROR_CODES.has(error.code)) {
        return { status: "unavailable" };
      }
      return {
        status: "error",
        errorCode: error.code,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      };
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
        currency: (hold.currency || "USD").trim(),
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
      if (UNAVAILABLE_ERROR_CODES.has(error.code)) {
        throw new BookingHoldRejectedError({ status: "unavailable" });
      }
      throw new BookingHoldRejectedError({
        status: "error",
        errorCode: error.code,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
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
): Promise<ReleaseBookingHoldResult> {
  try {
    await releaseBookingHold(holdId, guestHoldToken, options);
    return "released";
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (error.code === "PAYMENT_IN_PROGRESS") {
        return "payment_in_progress";
      }
      if (
        TERMINAL_RELEASE_ERROR_CODES.has(error.code) ||
        error.statusCode === 404 ||
        error.statusCode === 410
      ) {
        return "ignored";
      }
      if (error.isNetworkError || error.statusCode >= 500) {
        return "failed";
      }
      return "ignored";
    }
    return "failed";
  }
}

export async function syncBookingHoldLive(
  holdId: string,
  guestHoldToken?: string | null,
): Promise<SyncedBookingHold | null> {
  try {
    const response = await getBookingHold(holdId, guestHoldToken);
    const expiresAtMs = Date.parse(response.hold.expiresAt);
    return {
      status: response.hold.status,
      expiresAt: Number.isNaN(expiresAtMs)
        ? Date.now() + response.hold.expiresInMs
        : expiresAtMs,
    };
  } catch {
    return null;
  }
}

function buildRestoredHoldSnapshot(
  hold: BookingHoldApiDto,
  locale: AppLocale,
): RestoredHoldSnapshot {
  const classId = normalizeClassId(hold.vehicleClass.slug);
  const className = resolveLocalizedClassName(hold.vehicleClass, locale);
  const isOther =
    Boolean(hold.passengerPhone) ||
    hold.passengerName.trim().toLowerCase() !==
      hold.contactName.trim().toLowerCase();
  const vehicle: RestoredHoldSnapshot["vehicle"] =
    hold.timing === "scheduled" && hold.vehicleModel
      ? {
          kind: "model",
          classId,
          modelId: hold.vehicleModel.slug,
        }
      : {
          kind: "class",
          classId,
        };
  const quote: VehicleQuote = {
    classId,
    className,
    ...(hold.timing === "scheduled" && hold.vehicleModel
      ? {
          modelId: hold.vehicleModel.slug,
          modelName: hold.vehicleModel.displayName,
        }
      : {}),
    amount: hold.quotedFareCents / 100,
    fareCents: hold.quotedFareCents,
    currency: (hold.currency || "USD").trim(),
    pricingKind: hold.pricingKind,
  };

  return {
    trip: {
      service: hold.service,
      timing: hold.timing,
      pickup: hold.pickupLocation,
      destination: hold.dropoffLocation ?? "",
      hours: hold.hours != null ? String(hold.hours) : "",
      date:
        hold.timing === "scheduled"
          ? extractCairoIsoDate(hold.scheduledAt)
          : "",
      time:
        hold.timing === "scheduled"
          ? extractCairoIsoTime(hold.scheduledAt)
          : "",
      passengers: String(Math.max(1, hold.passengers)),
      luggage: String(Math.max(0, hold.luggage)),
    },
    ...(hold.packageId ? { packageId: hold.packageId } : {}),
    vehicle,
    quote,
    details: {
      name: hold.contactName,
      phone: hold.contactPhone,
      email: hold.contactEmail,
      other: isOther,
      passengerName: isOther ? hold.passengerName : "",
      passengerPhone: isOther ? (hold.passengerPhone ?? "") : "",
      airport: hold.isAirportPickup,
      flight: hold.flightNumber ?? "",
    },
    scope: hold.scope,
    organizationId: hold.organizationId,
  };
}

/**
 * Restores an authenticated customer booking hold via `GET /api/v1/booking/holds/:id`
 * without using any persisted `guestHoldToken`.
 */
export async function restoreBookingHoldLive(
  holdId: string,
  locale: AppLocale = "en",
  signal?: AbortSignal,
): Promise<RestoreBookingHoldResult> {
  try {
    const response = await getBookingHold(holdId, null, signal);
    const { hold } = response;
    const snapshot = buildRestoredHoldSnapshot(hold, locale);
    const parsedExpiresAt = Date.parse(hold.expiresAt);
    const expiresAt = Number.isNaN(parsedExpiresAt)
      ? Date.now() + hold.expiresInMs
      : parsedExpiresAt;

    if (hold.status === "consumed") {
      return { status: "consumed" };
    }
    if (hold.status === "released") {
      return { status: "released", snapshot };
    }
    if (hold.status === "expired" || expiresAt <= Date.now()) {
      return { status: "expired", snapshot };
    }

    return {
      status: "active",
      hold: {
        holdId: hold.id,
        quote: snapshot.quote,
        expiresAt,
        guestHoldToken: null,
        quotedFareCents: hold.quotedFareCents,
        scope: hold.scope,
        organizationId: hold.organizationId,
      },
      snapshot,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    if (error instanceof ApiClientError) {
      if (error.code === "HOLD_ALREADY_CONSUMED") {
        return { status: "consumed" };
      }
      if (error.code === "HOLD_EXPIRED" || error.statusCode === 410) {
        return { status: "expired" };
      }
      if (error.code === "HOLD_RELEASED") {
        return { status: "released" };
      }
      if (
        error.statusCode === 404 ||
        error.statusCode === 403 ||
        error.statusCode === 409 ||
        error.code === "HOLD_NOT_FOUND" ||
        error.code === "HOLD_FORBIDDEN"
      ) {
        return { status: "not_found" };
      }
      return {
        status: "network_error",
        errorCode: error.code,
      };
    }
    return {
      status: "network_error",
      errorCode: "NETWORK_ERROR",
    };
  }
}

export async function submitBookingPaymentLive(
  input: SubmitSimulatedPaymentInput,
): Promise<SimulatedPaymentResult> {
  try {
    const response = await submitBookingPayment(
      {
        holdId: input.holdId,
        ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
        ...(isPaymentSimulationEnabled()
          ? { simulateOutcome: input.outcome }
          : {}),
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
        date:
          trip.timing === "scheduled"
            ? extractCairoIsoDate(trip.scheduledAt)
            : "",
        time:
          trip.timing === "scheduled"
            ? extractCairoIsoTime(trip.scheduledAt)
            : "",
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
        currency: (trip.currency || payment.currency || "USD").trim(),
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
      if (
        error.statusCode === 410 ||
        error.code === "HOLD_EXPIRED" ||
        error.code === "HOLD_RELEASED" ||
        error.code === "HOLD_NOT_FOUND"
      ) {
        return { status: "expired", errorCode: error.code };
      }
      if (
        error.code === "PAYMENT_RECONCILIATION_PENDING" ||
        error.code === "CHECKOUT_REFERENCE_EXHAUSTED" ||
        error.code === "HOLD_ALREADY_CONSUMED"
      ) {
        return {
          status: "pending",
          errorCode: error.code,
          reconciliationRequired: true,
        };
      }
      if (
        error.code === "PAYMENT_IN_PROGRESS" ||
        error.code === "PAYMENT_GATEWAY_UNAVAILABLE" ||
        error.isNetworkError ||
        error.statusCode >= 500
      ) {
        return {
          status: "pending",
          errorCode: error.code,
        };
      }
      if (error.code === "PAYMENT_CANCELLED") {
        return { status: "cancelled", errorCode: error.code };
      }
      return {
        status: "failed",
        errorCode: error.code,
        isNetworkError: false,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      };
    }
    return {
      status: "pending",
      errorCode: "NETWORK_ERROR",
    };
  }
}
