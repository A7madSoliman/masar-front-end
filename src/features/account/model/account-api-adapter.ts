import type { VehicleClassId } from "@/features/booking";
import type {
  AccountProfileApiDto,
  CancelAccountBookingResponse,
  GetAccountBookingDetailResponse,
  GetAccountOverviewResponse,
  IndividualReceiptApiDto,
  IndividualReceiptListItemApiDto,
  PersonalBookingApiDto,
  PersonalBookingDetailApiDto,
} from "@/lib/api/account";
import type { AuthUser } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import type { AppMessages } from "@/lib/i18n/messages";
import type { PersonalProfile } from "./profile";
import type {
  IndividualReceiptDetail,
  IndividualReceiptListItem,
  PersonalBooking,
  PersonalBookingDetail,
  PersonalBookingDetailBundle,
  PersonalBookingSummary,
} from "./types";

const KNOWN_VEHICLE_CLASSES = new Set<VehicleClassId>([
  "executive-sedan",
  "luxury-sedan",
  "executive-suv",
]);

function normalizeVehicleClassId(slug: string): VehicleClassId {
  if (KNOWN_VEHICLE_CLASSES.has(slug as VehicleClassId)) {
    return slug as VehicleClassId;
  }
  return "executive-sedan";
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export function isUnauthorizedApiError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.statusCode === 401 || error.code === "UNAUTHORIZED")
  );
}

export function adaptSessionUserToProfile(user: AuthUser): PersonalProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    emailVerified: user.emailVerified,
    emailVerifiedAt: user.emailVerifiedAt,
    hasPassword: true,
    googleLinked: false,
    signInMethods: [
      { id: "email-password", linked: true },
      { id: "google", linked: false },
    ],
    memberships: user.memberships,
  };
}

export function adaptAccountProfile(
  dto: AccountProfileApiDto,
): PersonalProfile {
  return {
    id: dto.id,
    fullName: dto.fullName,
    phone: dto.phone,
    email: dto.email,
    emailVerified: dto.emailVerified,
    emailVerifiedAt: dto.emailVerifiedAt,
    hasPassword: dto.hasPassword,
    googleLinked: dto.googleLinked,
    signInMethods: dto.signInMethods.map((method) => ({
      id: method.id,
      linked: method.linked,
    })),
    memberships: dto.memberships,
  };
}

export function adaptPersonalBooking(
  dto: PersonalBookingApiDto,
): PersonalBooking {
  return {
    id: dto.id,
    reference: dto.reference,
    receiptReference:
      dto.receiptReference ?? dto.receipt?.receiptReference ?? null,
    status: dto.status,
    paymentStatus: dto.paymentStatus,
    passengerName: dto.passengerName,
    bookingContactName: dto.contactName,
    bookingContactEmail: dto.contactEmail,
    bookingContactPhone: dto.contactPhone,
    from: dto.pickupLocation,
    to: dto.dropoffLocation,
    scheduledAt: dto.scheduledAt,
    bookedAt: dto.bookedAt,
    service: dto.service,
    timing: dto.timing,
    vehicleClassId: normalizeVehicleClassId(dto.vehicleClassSlug),
    vehicleClassName: dto.vehicleClassName,
    vehicleModel: dto.vehicleModel,
    fareCents: dto.fareCents,
    currency: dto.currency.trim(),
    hours: dto.hours,
    isAirportPickup: dto.isAirportPickup,
    flightNumber: dto.flightNumber,
  };
}

export function adaptPersonalBookingDetail(
  dto: PersonalBookingDetailApiDto,
): PersonalBookingDetail {
  return {
    ...adaptPersonalBooking(dto),
    payment: dto.payment,
  };
}

export function adaptIndividualReceiptListItem(
  dto: IndividualReceiptListItemApiDto,
): IndividualReceiptListItem {
  return {
    id: dto.id,
    receiptReference: dto.receiptReference,
    tripId: dto.tripId,
    paymentId: dto.paymentId,
    amountCents: dto.amountCents,
    currency: dto.currency.trim(),
    issuedAt: dto.issuedAt,
    payment: dto.payment,
    trip: {
      id: dto.trip.id,
      reference: dto.trip.reference,
      status: dto.trip.status,
      service: dto.trip.service,
      timing: dto.trip.timing,
      from: dto.trip.pickupLocation,
      to: dto.trip.dropoffLocation,
      hours: dto.trip.hours,
      scheduledAt: dto.trip.scheduledAt,
      bookedAt: dto.trip.bookedAt,
      vehicleClassId: normalizeVehicleClassId(dto.trip.vehicleClassSlug),
      vehicleClassName: dto.trip.vehicleClassName,
      vehicleModel: dto.trip.vehicleModel,
      passengerName: dto.trip.passengerName,
    },
  };
}

export function adaptIndividualReceiptDetail(
  dto: IndividualReceiptApiDto,
): IndividualReceiptDetail {
  return {
    id: dto.id,
    receiptReference: dto.receiptReference,
    tripId: dto.tripId,
    paymentId: dto.paymentId,
    amountCents: dto.amountCents,
    currency: dto.currency.trim(),
    issuedAt: dto.issuedAt,
    payment: dto.payment,
    trip: {
      id: dto.trip.id,
      reference: dto.trip.reference,
      status: dto.trip.status,
      service: dto.trip.service,
      timing: dto.trip.timing,
      from: dto.trip.pickupLocation,
      to: dto.trip.dropoffLocation,
      hours: dto.trip.hours,
      scheduledAt: dto.trip.scheduledAt,
      bookedAt: dto.trip.bookedAt,
      vehicleClassId: normalizeVehicleClassId(dto.trip.vehicleClassSlug),
      vehicleClassName: dto.trip.vehicleClassName,
      vehicleModel: dto.trip.vehicleModel,
      passengerName: dto.trip.passengerName,
      bookingContactName: dto.trip.contactName,
      bookingContactEmail: dto.trip.contactEmail,
      bookingContactPhone: dto.trip.contactPhone,
      isAirportPickup: dto.trip.isAirportPickup,
      flightNumber: dto.trip.flightNumber,
    },
    snapshot: dto.snapshot,
  };
}

export function adaptAccountOverviewResponse(
  response: GetAccountOverviewResponse,
): {
  summary: PersonalBookingSummary;
  nextUpcomingBooking: PersonalBooking | null;
  recentBookings: PersonalBooking[];
} {
  return {
    summary: response.summary,
    nextUpcomingBooking: response.nextUpcomingBooking
      ? adaptPersonalBooking(response.nextUpcomingBooking)
      : null,
    recentBookings: response.recentBookings.map(adaptPersonalBooking),
  };
}

export function adaptBookingDetailResponse(
  response: GetAccountBookingDetailResponse,
): PersonalBookingDetailBundle {
  return {
    booking: adaptPersonalBookingDetail(response.booking),
    receipt: response.receipt
      ? adaptIndividualReceiptDetail(response.receipt)
      : null,
  };
}

/**
 * Adapts `POST /api/v1/account/bookings/:reference/cancel`, which omits the
 * top-level `receipt` object, while preserving any previously loaded receipt
 * detail with the updated booking status.
 */
export function adaptCancelledBookingBundle(
  response: CancelAccountBookingResponse,
  previous: PersonalBookingDetailBundle | null,
): PersonalBookingDetailBundle {
  const booking = adaptPersonalBookingDetail(response.booking);
  const receipt = previous?.receipt
    ? {
        ...previous.receipt,
        trip: {
          ...previous.receipt.trip,
          status: booking.status,
        },
      }
    : null;
  return { booking, receipt };
}

export function isBookingCancellable(
  booking: Pick<PersonalBooking, "status" | "scheduledAt">,
  nowMs: number = Date.now(),
): boolean {
  if (booking.status !== "booked") {
    return false;
  }
  const scheduledMs = Date.parse(booking.scheduledAt);
  return Number.isFinite(scheduledMs) && scheduledMs > nowMs;
}

const CARD_BRAND_LABELS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  card: "Card",
};

/**
 * Formats PCI-safe card metadata (`Visa •••• 4242`) or returns `null` when
 * card metadata is unavailable so UI falls back to the localized paid label.
 */
export function formatCardSummary(
  cardBrand: string | null | undefined,
  cardLast4: string | null | undefined,
): string | null {
  const last4 = cardLast4?.trim();
  if (!last4 || !/^\d{4}$/.test(last4)) {
    return null;
  }
  const normalizedBrand = cardBrand?.trim().toLowerCase() ?? "";
  const brandLabel =
    CARD_BRAND_LABELS[normalizedBrand] ??
    (cardBrand?.trim()
      ? `${cardBrand.trim().charAt(0).toUpperCase()}${cardBrand.trim().slice(1)}`
      : null);
  return brandLabel ? `${brandLabel} •••• ${last4}` : `•••• ${last4}`;
}

type ProfileCardErrors =
  AppMessages["account"]["profile"]["profileCard"]["errors"];
type PasswordErrors = AppMessages["account"]["profile"]["password"]["errors"];
type CancelBookingErrors =
  AppMessages["account"]["bookings"]["cancel"]["errors"];

export interface MappedCancelBookingApiError {
  code: string | null;
  message: string;
  shouldRefresh: boolean;
  keepDialogOpen: boolean;
}

export function mapCancelBookingApiError(
  error: unknown,
  labels: CancelBookingErrors,
): MappedCancelBookingApiError {
  if (!(error instanceof ApiClientError)) {
    return {
      code: null,
      message: labels.generic,
      shouldRefresh: false,
      keepDialogOpen: true,
    };
  }

  switch (error.code) {
    case "DEMO_ACCOUNT_RESTRICTED":
      return {
        code: error.code,
        message: labels.demoAccountRestricted,
        shouldRefresh: false,
        keepDialogOpen: false,
      };
    case "BOOKING_NOT_FOUND":
      return {
        code: error.code,
        message: labels.notFound,
        shouldRefresh: true,
        keepDialogOpen: false,
      };
    case "TRIP_ALREADY_CANCELLED":
      return {
        code: error.code,
        message: labels.alreadyCancelled,
        shouldRefresh: true,
        keepDialogOpen: false,
      };
    case "TRIP_NOT_CANCELLABLE":
      return {
        code: error.code,
        message: labels.notCancellable,
        shouldRefresh: true,
        keepDialogOpen: false,
      };
    case "CANCELLATION_WINDOW_CLOSED":
      return {
        code: error.code,
        message: labels.windowClosed,
        shouldRefresh: true,
        keepDialogOpen: false,
      };
    case "NETWORK_ERROR":
      return {
        code: error.code,
        message: labels.networkError,
        shouldRefresh: false,
        keepDialogOpen: true,
      };
    default:
      return {
        code: error.code ?? null,
        message: labels.generic,
        shouldRefresh: false,
        keepDialogOpen: true,
      };
  }
}

function classifyFieldValidationMessage(
  messages: readonly string[] | undefined,
): "tooLong" | "tooShort" | "required" | "invalidChars" | "other" {
  const raw = messages?.[0]?.toLowerCase() ?? "";
  if (/too long|at most|max(?:imum)?|cannot exceed|exceed/i.test(raw)) {
    return "tooLong";
  }
  if (/too short|at least|min(?:imum)?/i.test(raw)) {
    return "tooShort";
  }
  if (/required|cannot be empty|must not be empty/i.test(raw)) {
    return "required";
  }
  if (
    /only (?:contain )?letters|contain only letters|letters, spaces|invalid characters|unsupported characters/i.test(
      raw,
    )
  ) {
    return "invalidChars";
  }
  return "other";
}

export interface MappedProfileApiError {
  fieldErrors: Partial<Record<"fullName" | "phone", string>>;
  formError: string | null;
}

export function mapProfileApiError(
  error: unknown,
  labels: ProfileCardErrors,
): MappedProfileApiError {
  if (!(error instanceof ApiClientError)) {
    return { fieldErrors: {}, formError: labels.generic };
  }

  if (error.code === "NETWORK_ERROR") {
    return { fieldErrors: {}, formError: labels.networkError };
  }

  if (error.code === "RATE_LIMIT_EXCEEDED" || error.statusCode === 429) {
    return { fieldErrors: {}, formError: labels.rateLimited };
  }

  if (error.code === "DEMO_ACCOUNT_RESTRICTED") {
    return { fieldErrors: {}, formError: labels.demoAccountRestricted };
  }

  if (error.code === "VALIDATION_ERROR") {
    const fieldErrors: Partial<Record<"fullName" | "phone", string>> = {};
    if (error.fieldErrors?.fullName?.length) {
      const kind = classifyFieldValidationMessage(error.fieldErrors.fullName);
      fieldErrors.fullName =
        kind === "tooLong"
          ? labels.fullNameTooLong
          : kind === "tooShort"
            ? labels.fullNameTooShort
            : kind === "required"
              ? labels.fullNameRequired
              : kind === "invalidChars"
                ? labels.fullNameInvalidChars
                : labels.fullNameInvalid;
    }
    if (error.fieldErrors?.phone?.length) {
      const kind = classifyFieldValidationMessage(error.fieldErrors.phone);
      fieldErrors.phone =
        kind === "tooLong" ? labels.phoneTooLong : labels.phoneInvalid;
    }
    const formMessages = error.fieldErrors?._form;
    if (Object.keys(fieldErrors).length > 0) {
      return {
        fieldErrors,
        formError: formMessages?.length ? labels.formValidation : null,
      };
    }
    return {
      fieldErrors: {},
      formError: labels.formValidation,
    };
  }

  return { fieldErrors: {}, formError: labels.generic };
}

export interface MappedPasswordApiError {
  fieldErrors: Partial<
    Record<"currentPassword" | "newPassword" | "confirmPassword", string>
  >;
  formError: string | null;
}

export function mapPasswordApiError(
  error: unknown,
  labels: PasswordErrors,
): MappedPasswordApiError {
  if (!(error instanceof ApiClientError)) {
    return { fieldErrors: {}, formError: labels.generic };
  }

  if (error.code === "NETWORK_ERROR") {
    return { fieldErrors: {}, formError: labels.networkError };
  }

  if (error.code === "INVALID_CURRENT_PASSWORD") {
    return {
      fieldErrors: { currentPassword: labels.wrongCurrentPassword },
      formError: null,
    };
  }

  if (error.code === "PASSWORD_NOT_SET") {
    return { fieldErrors: {}, formError: labels.passwordNotSet };
  }

  if (
    error.code === "PASSWORD_CHANGED_CONCURRENTLY" ||
    error.statusCode === 409
  ) {
    return { fieldErrors: {}, formError: labels.concurrentChange };
  }

  if (error.code === "RATE_LIMIT_EXCEEDED" || error.statusCode === 429) {
    return { fieldErrors: {}, formError: labels.rateLimited };
  }

  if (error.code === "DEMO_ACCOUNT_RESTRICTED") {
    return { fieldErrors: {}, formError: labels.demoAccountRestricted };
  }

  if (error.code === "VALIDATION_ERROR") {
    const fieldErrors: Partial<
      Record<"currentPassword" | "newPassword" | "confirmPassword", string>
    > = {};
    if (error.fieldErrors?.currentPassword?.length) {
      const kind = classifyFieldValidationMessage(
        error.fieldErrors.currentPassword,
      );
      fieldErrors.currentPassword =
        kind === "tooLong"
          ? labels.currentTooLong
          : kind === "required"
            ? labels.currentRequired
            : labels.currentInvalid;
    }
    if (error.fieldErrors?.newPassword?.length) {
      const rawMsg = error.fieldErrors.newPassword[0]?.toLowerCase() ?? "";
      const kind = classifyFieldValidationMessage(
        error.fieldErrors.newPassword,
      );
      fieldErrors.newPassword = rawMsg.includes("different")
        ? labels.newSameAsCurrent
        : kind === "tooLong"
          ? labels.newTooLong
          : kind === "tooShort"
            ? labels.newTooShort
            : kind === "required"
              ? labels.newRequired
              : labels.newInvalid;
    }
    if (error.fieldErrors?.confirmPassword?.length) {
      fieldErrors.confirmPassword = labels.confirmMismatch;
    }
    const formMessages = error.fieldErrors?._form;
    if (Object.keys(fieldErrors).length > 0) {
      return {
        fieldErrors,
        formError: formMessages?.length ? labels.formValidation : null,
      };
    }
    return {
      fieldErrors: {},
      formError: labels.formValidation,
    };
  }

  return { fieldErrors: {}, formError: labels.generic };
}
