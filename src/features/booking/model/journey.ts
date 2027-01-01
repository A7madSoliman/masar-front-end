import type { RevalidationResult } from "./checkout";
import {
  applyLockedCustomerDetails,
  emptyDetails,
  issues,
  resolveCustomerContactLocks,
  type Access,
  type Details,
} from "./identity";
import { activeFields, validateTrip } from "./cairo-schedule";
import {
  freshCheckout,
  initialJourney,
  isPaymentLocked,
  type Action,
  type Journey,
} from "./journey-types";

export type {
  Action,
  BookingDraft,
  CorporateContext,
  HoldStatus,
  Journey,
  JourneyHold,
  PaymentStatus,
  RevalidationState,
  Service,
  Step,
  Timing,
  Trip,
  VehicleQuote,
  VehicleSelection,
} from "./journey-types";
export { initialJourney, steps } from "./journey-types";
export type { Field } from "./cairo-schedule";
export {
  activeFields,
  parseCairoSchedule,
  SCHEDULED_AT_PAST_SKEW_MS,
  validateTrip,
} from "./cairo-schedule";

function withoutGatewayReturn(state: Journey): Journey {
  if (state.gatewayReturnTo === undefined) return state;
  const next = { ...state };
  delete next.gatewayReturnTo;
  return next;
}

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
              pickup: action.packagePickup ?? "",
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
    case "restoreDraft": {
      const resolvedAccess =
        action.access !== undefined ? action.access : state.draft.access;
      const rawDetails =
        action.details !== undefined ? action.details : state.draft.details;
      const resolvedDetails =
        rawDetails && action.step !== "payment"
          ? applyLockedCustomerDetails(rawDetails, resolvedAccess)
          : rawDetails;
      const baseRestored: Journey = {
        step: action.step,
        draft: {
          trip: action.trip,
          access: resolvedAccess,
          details: resolvedDetails,
          packageId: action.packageId,
          vehicle: action.vehicle,
          quote: action.quote,
        },
        ...freshCheckout(),
        ...(action.revalidation !== undefined
          ? { revalidation: action.revalidation }
          : action.step === "review"
            ? { revalidation: { status: "loading" } }
            : {}),
        ...(action.hold !== undefined ? { hold: action.hold } : {}),
        corporate:
          action.corporate !== undefined ? action.corporate : state.corporate,
      };
      if (action.revalidationResult) {
        return applyRevalidation(baseRestored, action.revalidationResult);
      }
      return baseRestored;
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
      const baseDetails = draft.details ?? emptyDetails;
      return {
        step: "details",
        draft: {
          ...draft,
          access: action.access,
          // Signed-in customers always book with their locked account contact fields.
          details: applyLockedCustomerDetails(baseDetails, action.access),
        },
        ...freshCheckout(),
        corporate: state.corporate,
      };
    }
    case "details":
      return step === "details"
        ? {
            ...state,
            draft: {
              ...draft,
              details: applyLockedCustomerDetails(action.details, draft.access),
            },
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
      return {
        ...state,
        payment: "processing",
        paymentErrorCode: null,
        paymentFieldErrors: undefined,
      };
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
            ...(action.fieldErrors
              ? { paymentFieldErrors: action.fieldErrors }
              : {}),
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
      // Never mutate a draft once a hold/payment is in flight: the hold is
      // already bound to the actor that created it on the backend.
      if (step === "payment" || state.hold || isPaymentLocked(state.payment)) {
        return state;
      }
      const sameCustomer =
        draft.access?.kind === "customer" &&
        draft.access.email === action.access.email;
      const nextFullName =
        action.access.fullName !== undefined
          ? action.access.fullName
          : sameCustomer && draft.access?.kind === "customer"
            ? draft.access.fullName
            : undefined;
      const nextPhone =
        action.access.phone !== undefined
          ? action.access.phone
          : sameCustomer && draft.access?.kind === "customer"
            ? draft.access.phone
            : undefined;
      const nextAccess: Access = {
        kind: "customer",
        email: action.access.email,
        ...(nextFullName !== undefined ? { fullName: nextFullName } : {}),
        ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
      };
      const prevLocks = resolveCustomerContactLocks(draft.access);
      const nextLocks = resolveCustomerContactLocks(nextAccess);
      const existingDetails = draft.details ?? emptyDetails;
      const baseDetails: Details = {
        ...existingDetails,
        name:
          prevLocks.nameLocked &&
          !nextLocks.nameLocked &&
          existingDetails.name === prevLocks.lockedName
            ? ""
            : existingDetails.name,
        phone:
          prevLocks.phoneLocked &&
          !nextLocks.phoneLocked &&
          existingDetails.phone === prevLocks.lockedPhone
            ? ""
            : existingDetails.phone,
      };
      const nextDetails = applyLockedCustomerDetails(baseDetails, nextAccess);

      // A freshly hydrated authenticated session skips the booking gateway,
      // matching the explicit customer-access flow.
      if (step === "gateway" && draft.vehicle && draft.quote) {
        return {
          step: "details",
          draft: {
            ...draft,
            access: nextAccess,
            details: nextDetails,
          },
          ...freshCheckout(),
          corporate: state.corporate,
        };
      }
      const alreadySynced =
        draft.access?.kind === "customer" &&
        draft.access.email === nextAccess.email &&
        draft.access.fullName === nextAccess.fullName &&
        draft.access.phone === nextAccess.phone &&
        existingDetails.name === nextDetails.name &&
        existingDetails.email === nextDetails.email &&
        existingDetails.phone === nextDetails.phone;
      if (alreadySynced) {
        return state;
      }
      return {
        ...state,
        draft: {
          ...draft,
          access: nextAccess,
          details: nextDetails,
        },
      };
    }
    case "clearSessionAccess": {
      if (draft.access?.kind !== "customer") return state;
      // Once checkout is under way (review/payment/confirmation) the draft is
      // frozen; before that, return to an editable guest email cleanly.
      if (step === "review" || step === "payment" || step === "confirmation") {
        return state;
      }
      return {
        ...state,
        draft: {
          ...draft,
          access: { kind: "guest" },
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
            ? applyLockedCustomerDetails(emptyDetails, access)
            : undefined,
        },
        ...freshCheckout(),
        corporate: state.corporate,
      };
    }
    case "next":
      if (step === "trip") {
        return Object.keys(
          validateTrip(draft.trip, Date.now(), action.fleetCapacity),
        ).length
          ? state
          : { ...state, step: "vehicle", ...freshCheckout() };
      }
      if (step === "vehicle") {
        if (!draft.vehicle || !draft.quote) return state;
        if (draft.access) {
          const existingDetails = draft.details ?? emptyDetails;
          return {
            ...state,
            step: "details",
            draft: {
              ...draft,
              details: applyLockedCustomerDetails(
                existingDetails,
                draft.access,
              ),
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
