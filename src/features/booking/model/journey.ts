import { validEmail } from "@/features/auth";
import type {
  BookingHold as CheckoutHold,
  ConfirmedBooking,
  RevalidationResult,
} from "./checkout";
import { emptyDetails, issues, type Access, type Details } from "./identity";
import type { BookingHandoff, PackageId } from "./handoff";
import type { Trip } from "./trip";
import type { VehicleQuote, VehicleSelection } from "./vehicle-search";

export type { Service, Timing, Trip } from "./trip";
export type { VehicleQuote, VehicleSelection } from "./vehicle-search";

export interface BookingDraft {
  trip: Trip;
  access?: Access;
  details?: Details;
  packageId?: PackageId;
  vehicle?: VehicleSelection;
  quote?: VehicleQuote;
}

export const steps = [
  "trip",
  "vehicle",
  "gateway",
  "details",
  "review",
  "payment",
  "confirmation",
] as const;
export type Step = (typeof steps)[number];

export type RevalidationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "valid"; quote: VehicleQuote }
  | {
      status: "priceChanged";
      previousQuote: VehicleQuote;
      updatedQuote: VehicleQuote;
      accepted: boolean;
    }
  | { status: "unavailable" }
  | {
      status: "error";
      errorCode?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export type HoldStatus = "active" | "expired" | "consumed";

export interface JourneyHold {
  status: HoldStatus;
  holdId: string;
  quote: VehicleQuote;
  expiresAt: number;
  guestHoldToken?: string | null;
  quotedFareCents?: number;
  scope?: "personal" | "corporate";
  organizationId?: string | null;
}

export type PaymentStatus =
  | "idle"
  | "processing"
  | "pending"
  | "reconciliationPending"
  | "failed"
  | "cancelled";

export const SCHEDULED_AT_PAST_SKEW_MS = 5 * 60 * 1000;
const CAIRO_TIME_ZONE = "Africa/Cairo";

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

function isPaymentLocked(payment: PaymentStatus): boolean {
  return (
    payment === "processing" ||
    payment === "pending" ||
    payment === "reconciliationPending"
  );
}

/** In-memory corporate entry context. Never persisted outside the journey. */
export interface CorporateContext {
  organizationId: string;
  organizationName: string;
}

export interface Journey {
  step: Step;
  draft: BookingDraft;
  gatewayReturnTo?: "details";
  revalidation: RevalidationState;
  hold: JourneyHold | null;
  payment: PaymentStatus;
  paymentErrorCode?: string | null;
  confirmation: ConfirmedBooking | null;
  corporate: CorporateContext | null;
}

function freshCheckout(): Pick<
  Journey,
  "revalidation" | "hold" | "payment" | "paymentErrorCode" | "confirmation"
> {
  return {
    revalidation: { status: "idle" },
    hold: null,
    payment: "idle",
    paymentErrorCode: null,
    confirmation: null,
  };
}

function withoutGatewayReturn(state: Journey): Journey {
  if (state.gatewayReturnTo === undefined) return state;
  const next = { ...state };
  delete next.gatewayReturnTo;
  return next;
}

export const initialJourney: Journey = {
  step: "trip",
  draft: {
    trip: {
      service: "pointToPoint",
      timing: "scheduled",
      pickup: "",
      destination: "",
      hours: "",
      date: "",
      time: "",
      passengers: "1",
      luggage: "0",
    },
  },
  ...freshCheckout(),
  corporate: null,
};

export type Field = Exclude<keyof Trip, "service" | "timing">;

export function activeFields(trip: Trip): Field[] {
  const fields: Field[] = [
    "pickup",
    trip.service === "hourly" ? "hours" : "destination",
  ];
  if (trip.timing === "scheduled") fields.push("date", "time");
  return [...fields, "passengers", "luggage"];
}

export function validateTrip(trip: Trip, nowMs: number = Date.now()) {
  const errors: Partial<
    Record<
      Field,
      | "required"
      | "positive"
      | "passengerCount"
      | "count"
      | "invalidSchedule"
      | "scheduleInPast"
    >
  > = {};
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
  return errors;
}

export type Action =
  | { type: "access"; access: Access }
  | { type: "details"; details: Details }
  | { type: "edit"; changes: Partial<Trip> }
  | {
      type: "hydrate";
      handoff: BookingHandoff;
      packageDestination?: string;
    }
  | { type: "clearPackage" }
  | {
      type: "selectVehicle";
      selection: VehicleSelection;
      quote: VehicleQuote;
      available: boolean;
      eligibleForCapacity: boolean;
    }
  | { type: "revalidateStart" }
  | { type: "revalidateResult"; result: RevalidationResult }
  | { type: "acceptPriceChange"; accepted: boolean }
  | { type: "holdCreated"; hold: CheckoutHold }
  | { type: "renewalRejected"; result: RevalidationResult }
  | { type: "holdExpired" }
  | { type: "holdSynced"; holdId: string; expiresAt: number; nowMs?: number }
  | { type: "paymentStart" }
  | {
      type: "paymentPending";
      errorCode?: string;
      reconciliationRequired?: boolean;
    }
  | { type: "paymentFailed"; errorCode?: string }
  | { type: "paymentCancelled"; errorCode?: string }
  | { type: "paymentExpired"; errorCode?: string }
  | { type: "paymentConfirmed"; confirmation: ConfirmedBooking }
  | { type: "setCorporateContext"; corporate: CorporateContext | null }
  | {
      type: "syncSessionAccess";
      access: {
        kind: "customer";
        email: string;
        fullName?: string;
        phone?: string | null;
      };
    }
  | { type: "changeVehicle" }
  | { type: "editTrip" }
  | { type: "editDetails" }
  | { type: "openGateway" }
  | { type: "newBooking" }
  | { type: "next" }
  | { type: "back" };

function applyRevalidation(
  state: Journey,
  result: RevalidationResult,
): Journey {
  if (result.status === "valid") {
    return {
      ...state,
      revalidation: { status: "valid", quote: result.quote },
      draft: { ...state.draft, quote: result.quote },
    };
  }
  if (result.status === "priceChanged") {
    const accepted = result.updatedQuote.amount <= result.previousQuote.amount;
    return {
      ...state,
      revalidation: {
        status: "priceChanged",
        previousQuote: result.previousQuote,
        updatedQuote: result.updatedQuote,
        accepted,
      },
      draft: {
        ...state.draft,
        quote: accepted ? result.updatedQuote : result.previousQuote,
      },
    };
  }
  if (result.status === "error") {
    return {
      ...state,
      revalidation: {
        status: "error",
        ...(result.errorCode ? { errorCode: result.errorCode } : {}),
        ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      },
    };
  }
  return { ...state, revalidation: { status: result.status } };
}

export function journeyReducer(state: Journey, action: Action): Journey {
  // Confirmation freezes the journey: only starting a new booking may reset it.
  if (state.confirmation !== null && action.type !== "newBooking") {
    return state;
  }

  const { draft, step } = state;
  switch (action.type) {
    case "hydrate": {
      if (action.handoff.kind === "package") {
        return {
          step: "trip",
          draft: {
            trip: {
              ...initialJourney.draft.trip,
              service: "pointToPoint",
              timing: "scheduled",
              destination: action.packageDestination ?? "",
            },
            packageId: action.handoff.packageId,
            vehicle: undefined,
            quote: undefined,
          },
          ...freshCheckout(),
          corporate: null,
        };
      }
      if (action.handoff.kind === "corporate") {
        return {
          step: "trip",
          draft: {
            trip: { ...initialJourney.draft.trip },
            packageId: undefined,
            vehicle: undefined,
            quote: undefined,
          },
          ...freshCheckout(),
          corporate: {
            organizationId: action.handoff.organizationId,
            organizationName: action.handoff.organizationName,
          },
        };
      }
      return {
        step: "trip",
        draft: {
          trip: {
            ...initialJourney.draft.trip,
            ...action.handoff.trip,
          },
          packageId: undefined,
          vehicle: undefined,
          quote: undefined,
        },
        ...freshCheckout(),
        corporate: null,
      };
    }
    case "clearPackage":
      if (isPaymentLocked(state.payment)) return state;
      return {
        step: "trip",
        draft: {
          ...draft,
          packageId: undefined,
          vehicle: undefined,
          quote: undefined,
        },
        ...freshCheckout(),
        corporate: state.corporate,
      };
    case "edit": {
      const trip = { ...draft.trip, ...action.changes };
      const pickupChanged = trip.pickup.trim() !== draft.trip.pickup.trim();
      const scheduleChanged =
        trip.timing !== draft.trip.timing ||
        (trip.timing === "scheduled" &&
          (trip.date !== draft.trip.date || trip.time !== draft.trip.time));
      let details = draft.details;
      if (details && (pickupChanged || scheduleChanged)) {
        details = {
          ...details,
          airport: !pickupChanged && details.airport,
          flight: "",
        };
      }
      const changed =
        trip.service !== draft.trip.service ||
        trip.timing !== draft.trip.timing ||
        activeFields(trip).some((field) => trip[field] !== draft.trip[field]);
      const packageChanged =
        trip.service !== "pointToPoint" ||
        trip.destination !== draft.trip.destination;
      const packageId = packageChanged ? undefined : draft.packageId;
      return {
        ...state,
        step: changed ? "trip" : step,
        draft: {
          ...draft,
          trip,
          details,
          packageId,
          vehicle: changed ? undefined : draft.vehicle,
          quote: changed ? undefined : draft.quote,
        },
        ...(changed ? freshCheckout() : {}),
      };
    }
    case "selectVehicle": {
      if (step !== "vehicle") return state;
      if (!action.available || !action.eligibleForCapacity) return state;
      if (
        action.selection.kind === "model" &&
        draft.trip.timing !== "scheduled"
      ) {
        return state;
      }
      return {
        ...state,
        draft: {
          ...draft,
          vehicle: action.selection,
          quote: action.quote,
        },
        ...freshCheckout(),
      };
    }
    case "access": {
      if (step !== "gateway" || !draft.vehicle || !draft.quote) return state;
      const details = draft.details ?? emptyDetails;
      return {
        step: "details",
        draft: {
          ...draft,
          access: action.access,
          details:
            action.access.kind === "customer" && !validEmail(details.email)
              ? { ...details, email: action.access.email }
              : details,
        },
        ...freshCheckout(),
        corporate: state.corporate,
      };
    }
    case "details":
      return step === "details"
        ? {
            ...state,
            draft: { ...draft, details: action.details },
            ...freshCheckout(),
          }
        : state;
    case "revalidateStart":
      return step === "review"
        ? { ...state, revalidation: { status: "loading" } }
        : state;
    case "revalidateResult":
      return step === "review"
        ? applyRevalidation(state, action.result)
        : state;
    case "acceptPriceChange":
      if (step !== "review" || state.revalidation.status !== "priceChanged") {
        return state;
      }
      return {
        ...state,
        revalidation: {
          ...state.revalidation,
          accepted: action.accepted,
        },
        draft: {
          ...state.draft,
          quote: action.accepted
            ? state.revalidation.updatedQuote
            : state.revalidation.previousQuote,
        },
      };
    case "holdCreated": {
      if (step === "review") {
        const revalidation = state.revalidation;
        const allowed =
          revalidation.status === "valid" ||
          (revalidation.status === "priceChanged" && revalidation.accepted);
        if (!allowed) return state;
      } else if (step === "payment") {
        if (state.hold?.status !== "expired") return state;
      } else {
        return state;
      }
      return {
        ...state,
        step: "payment",
        draft: { ...draft, quote: action.hold.quote },
        revalidation:
          state.revalidation.status === "priceChanged"
            ? {
                ...state.revalidation,
                updatedQuote: action.hold.quote,
              }
            : { status: "valid", quote: action.hold.quote },
        hold: {
          status: "active",
          holdId: action.hold.holdId,
          quote: action.hold.quote,
          expiresAt: action.hold.expiresAt,
          ...(action.hold.guestHoldToken !== undefined
            ? { guestHoldToken: action.hold.guestHoldToken }
            : {}),
          ...(action.hold.quotedFareCents !== undefined
            ? { quotedFareCents: action.hold.quotedFareCents }
            : {}),
          ...(action.hold.scope !== undefined
            ? { scope: action.hold.scope }
            : {}),
          ...(action.hold.organizationId !== undefined
            ? { organizationId: action.hold.organizationId }
            : {}),
        },
        payment: "idle",
        paymentErrorCode: null,
        confirmation: null,
      };
    }
    case "renewalRejected":
      if (step !== "payment" || isPaymentLocked(state.payment)) return state;
      return applyRevalidation(
        {
          ...state,
          step: "review",
          hold: null,
          payment: "idle",
          paymentErrorCode: null,
        },
        action.result,
      );
    case "holdExpired":
      if (step !== "payment" || !state.hold) return state;
      if (isPaymentLocked(state.payment)) return state;
      if (state.hold.status !== "active") return state;
      return {
        ...state,
        hold: { ...state.hold, status: "expired" },
        payment: "idle",
        paymentErrorCode: null,
      };
    case "holdSynced": {
      if (!state.hold || state.hold.holdId !== action.holdId) {
        return state;
      }
      if (state.hold.status === "consumed") {
        return state;
      }
      if (state.hold.status === "expired") {
        const nowMs = action.nowMs ?? Date.now();
        if (action.expiresAt <= nowMs) {
          return state;
        }
        return {
          ...state,
          hold: {
            ...state.hold,
            status: "active",
            expiresAt: action.expiresAt,
          },
        };
      }
      return {
        ...state,
        hold: { ...state.hold, expiresAt: action.expiresAt },
      };
    }
    case "paymentStart":
      if (
        step !== "payment" ||
        state.payment === "processing" ||
        state.payment === "reconciliationPending"
      ) {
        return state;
      }
      if (!state.hold || state.hold.status !== "active") return state;
      return { ...state, payment: "processing", paymentErrorCode: null };
    case "paymentPending":
      if (step !== "payment") return state;
      if (
        state.payment !== "processing" &&
        state.payment !== "pending" &&
        state.payment !== "reconciliationPending" &&
        !(
          state.payment === "idle" && action.errorCode === "PAYMENT_IN_PROGRESS"
        ) &&
        !(
          state.payment === "failed" &&
          action.errorCode === "PAYMENT_IN_PROGRESS"
        ) &&
        !(
          state.payment === "cancelled" &&
          action.errorCode === "PAYMENT_IN_PROGRESS"
        )
      ) {
        return state;
      }
      return {
        ...state,
        payment: action.reconciliationRequired
          ? "reconciliationPending"
          : "pending",
        paymentErrorCode: action.errorCode ?? null,
      };
    case "paymentFailed":
      return step === "payment" && state.payment === "processing"
        ? {
            ...state,
            payment: "failed",
            paymentErrorCode: action.errorCode ?? null,
          }
        : state;
    case "paymentCancelled":
      return step === "payment" && state.payment === "processing"
        ? {
            ...state,
            payment: "cancelled",
            paymentErrorCode: action.errorCode ?? null,
          }
        : state;
    case "paymentExpired":
      if (step !== "payment" || state.payment !== "processing") return state;
      return {
        ...state,
        hold: state.hold ? { ...state.hold, status: "expired" } : null,
        payment: "idle",
        paymentErrorCode: action.errorCode ?? "HOLD_EXPIRED",
      };
    case "paymentConfirmed":
      if (step !== "payment") return state;
      if (state.payment !== "processing") return state;
      if (!state.hold || state.hold.status !== "active") return state;
      if (
        !action.confirmation ||
        action.confirmation.paymentStatus !== "paid"
      ) {
        return state;
      }
      return {
        ...state,
        step: "confirmation",
        hold: { ...state.hold, status: "consumed" },
        payment: "idle",
        paymentErrorCode: null,
        confirmation: action.confirmation,
      };
    case "setCorporateContext": {
      if (isPaymentLocked(state.payment)) return state;
      const sameOrg =
        (state.corporate?.organizationId ?? null) ===
        (action.corporate?.organizationId ?? null);
      if (sameOrg) return state;
      return {
        ...state,
        corporate: action.corporate,
        hold: null,
        payment: "idle",
        paymentErrorCode: null,
      };
    }
    case "syncSessionAccess": {
      if (draft.access?.kind === "customer") return state;
      const existingDetails = draft.details ?? emptyDetails;
      const nextDetails: Details = {
        ...existingDetails,
        name: existingDetails.name.trim()
          ? existingDetails.name
          : (action.access.fullName ?? ""),
        email: existingDetails.email.trim()
          ? existingDetails.email
          : action.access.email,
        phone: existingDetails.phone.trim()
          ? existingDetails.phone
          : (action.access.phone ?? ""),
      };
      return {
        ...state,
        draft: {
          ...draft,
          access: { kind: "customer", email: action.access.email },
          details: nextDetails,
        },
      };
    }
    case "changeVehicle":
      return step === "review"
        ? {
            ...state,
            step: "vehicle",
            draft: {
              ...draft,
              vehicle: undefined,
              quote: undefined,
            },
            ...freshCheckout(),
          }
        : state;
    case "editTrip":
      return step === "review"
        ? { ...state, step: "trip", ...freshCheckout() }
        : state;
    case "editDetails":
      return step === "review"
        ? { ...state, step: "details", ...freshCheckout() }
        : state;
    case "openGateway":
      return step === "details"
        ? {
            ...state,
            step: "gateway",
            gatewayReturnTo: "details",
            ...freshCheckout(),
          }
        : state;
    case "newBooking": {
      const access =
        draft.access?.kind === "customer" ? draft.access : undefined;
      return {
        step: "trip",
        draft: {
          ...initialJourney.draft,
          access,
          details: access
            ? { ...emptyDetails, email: access.email }
            : undefined,
        },
        ...freshCheckout(),
        corporate: state.corporate,
      };
    }
    case "next":
      if (step === "trip") {
        return Object.keys(validateTrip(draft.trip)).length
          ? state
          : { ...state, step: "vehicle", ...freshCheckout() };
      }
      if (step === "vehicle") {
        if (!draft.vehicle || !draft.quote) return state;
        if (draft.access) {
          return {
            ...state,
            step: "details",
            draft: {
              ...draft,
              details:
                draft.details ??
                (draft.access.kind === "customer"
                  ? { ...emptyDetails, email: draft.access.email }
                  : emptyDetails),
            },
            ...freshCheckout(),
          };
        }
        return { ...state, step: "gateway", ...freshCheckout() };
      }
      if (step === "details") {
        if (
          !draft.details ||
          !draft.vehicle ||
          !draft.quote ||
          !draft.access ||
          Object.values(issues(draft.details)).some(Boolean)
        ) {
          return state;
        }
        return {
          ...state,
          step: "review",
          revalidation: { status: "loading" },
          hold: null,
          payment: "idle",
          confirmation: null,
        };
      }
      return state;
    case "back":
      if (step === "confirmation") return state;
      if (step === "payment") {
        if (isPaymentLocked(state.payment)) return state;
        return {
          ...state,
          step: "review",
          revalidation: { status: "loading" },
          hold: null,
          payment: "idle",
          confirmation: null,
        };
      }
      if (step === "review") {
        return {
          ...state,
          step: "details",
          ...freshCheckout(),
        };
      }
      if (step === "details" && draft.access?.kind === "guest") {
        return {
          ...state,
          step: "gateway",
          ...freshCheckout(),
        };
      }
      if (step === "gateway" && state.gatewayReturnTo === "details") {
        return withoutGatewayReturn({
          ...state,
          step: "details",
          ...freshCheckout(),
        });
      }
      if (step === "details" || step === "gateway") {
        return {
          ...state,
          step: "vehicle",
          ...freshCheckout(),
        };
      }
      if (step === "vehicle") {
        return {
          ...state,
          step: "trip",
          ...freshCheckout(),
        };
      }
      return state;
  }
}
