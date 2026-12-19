import {
  validEmail,
  emptyDetails,
  type Access,
  type Details,
} from "./identity";
import type { BookingHandoff, PackageId } from "./handoff";
import type { PricingKind, VehicleClassId } from "./vehicle-search";

export type Service = "pointToPoint" | "hourly";
export type Timing = "scheduled" | "onDemand";

// Preserve incomplete input and inactive fields when switching modes.
export interface Trip {
  service: Service;
  timing: Timing;
  pickup: string;
  destination: string;
  hours: string;
  date: string;
  time: string;
  passengers: string;
  luggage: string;
}

export type VehicleSelection =
  | { kind: "class"; classId: VehicleClassId }
  | { kind: "model"; classId: VehicleClassId; modelId: string };

export interface VehicleQuote {
  classId: VehicleClassId;
  modelId?: string;
  modelName?: string;
  amount: number;
  currency: "USD";
  pricingKind: PricingKind;
}

export interface BookingDraft {
  trip: Trip;
  access?: Access;
  details?: Details;
  packageId?: PackageId;
  vehicle?: VehicleSelection;
  quote?: VehicleQuote;
}

export const steps = ["trip", "vehicle", "gateway", "details"] as const;
export type Step = (typeof steps)[number];
export interface Journey {
  step: Step;
  draft: BookingDraft;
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

export function validateTrip(trip: Trip) {
  const errors: Partial<
    Record<
      Field,
      "required" | "positive" | "passengerCount" | "count" | "invalidSchedule"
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
  | { type: "next" }
  | { type: "back" };

export function journeyReducer(state: Journey, action: Action): Journey {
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
      };
    }
    case "clearPackage":
      return {
        step: "trip",
        draft: {
          ...draft,
          packageId: undefined,
          vehicle: undefined,
          quote: undefined,
        },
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
        step: changed ? "trip" : step,
        draft: {
          ...draft,
          trip,
          details,
          packageId,
          vehicle: changed ? undefined : draft.vehicle,
          quote: changed ? undefined : draft.quote,
        },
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
      };
    }
    case "details":
      return step === "details"
        ? { ...state, draft: { ...draft, details: action.details } }
        : state;
    case "next":
      if (step === "vehicle" && draft.vehicle && draft.quote)
        return {
          ...state,
          step: draft.access?.kind === "customer" ? "details" : "gateway",
        };
      if (step !== "trip" || Object.keys(validateTrip(draft.trip)).length)
        return state;
      return { ...state, step: "vehicle" };
    case "back":
      if (step === "details" && draft.access?.kind === "guest")
        return { ...state, step: "gateway" };
      if (step === "details" || step === "gateway")
        return { ...state, step: "vehicle" };
      return { ...state, step: "trip" };
  }
}
