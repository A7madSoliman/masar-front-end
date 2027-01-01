import type {
  BookingHold as CheckoutHold,
  ConfirmedBooking,
  RevalidationResult,
} from "./checkout";
import type { FleetCapacity } from "./cairo-schedule";
import type { PersistedBookingStep } from "./draft-storage";
import type { Access, Details } from "./identity";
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

export function isPaymentLocked(payment: PaymentStatus): boolean {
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
  paymentFieldErrors?: Record<string, string[] | undefined> | null;
  confirmation: ConfirmedBooking | null;
  corporate: CorporateContext | null;
}

export function freshCheckout(): Pick<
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

export type Action =
  | { type: "access"; access: Access }
  | { type: "details"; details: Details }
  | { type: "edit"; changes: Partial<Trip> }
  | {
      type: "hydrate";
      handoff: BookingHandoff;
      packagePickup?: string;
      packageDestination?: string;
    }
  | {
      type: "restoreDraft";
      step: PersistedBookingStep;
      trip: Trip;
      packageId?: PackageId;
      vehicle?: VehicleSelection;
      quote?: VehicleQuote;
      access?: Access;
      details?: Details;
      revalidation?: RevalidationState;
      revalidationResult?: RevalidationResult;
      hold?: JourneyHold | null;
      corporate?: CorporateContext | null;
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
  | {
      type: "paymentFailed";
      errorCode?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    }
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
  | { type: "clearSessionAccess" }
  | { type: "changeVehicle" }
  | { type: "editTrip" }
  | { type: "editDetails" }
  | { type: "openGateway" }
  | { type: "newBooking" }
  | { type: "next"; fleetCapacity?: FleetCapacity | null }
  | { type: "back" };
