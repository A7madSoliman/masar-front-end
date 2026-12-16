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
  { kind: "class"; classId: string } | { kind: "model"; modelId: string };

export interface BookingDraft {
  trip: Trip;
  packageId?: string;
  vehicle?: VehicleSelection;
}

export const steps = ["trip", "vehicle"] as const;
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

type Action =
  | { type: "edit"; changes: Partial<Trip> }
  | { type: "next" }
  | { type: "back" };

export function journeyReducer(state: Journey, action: Action): Journey {
  const { draft, step } = state;
  switch (action.type) {
    case "edit": {
      const trip = { ...draft.trip, ...action.changes };
      const changed =
        trip.service !== draft.trip.service ||
        trip.timing !== draft.trip.timing ||
        activeFields(trip).some((field) => trip[field] !== draft.trip[field]);
      // No availability service yet. Re-select after any search input changes.
      return {
        step: changed ? "trip" : step,
        draft: { ...draft, trip, vehicle: changed ? undefined : draft.vehicle },
      };
    }
    case "next":
      if (step !== "trip" || Object.keys(validateTrip(draft.trip)).length)
        return state;
      return { ...state, step: "vehicle" };
    case "back":
      return { ...state, step: "trip" };
  }
}
