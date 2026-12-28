import { emptyDetails } from "./identity";
import { describe, it, expect } from "vitest";
import {
  initialJourney,
  journeyReducer,
  validateTrip,
  type Journey,
  type VehicleQuote,
} from "./journey";

function emptyCheckout(): Pick<
  Journey,
  | "revalidation"
  | "hold"
  | "payment"
  | "paymentErrorCode"
  | "confirmation"
  | "corporate"
> {
  return {
    revalidation: { status: "idle" },
    hold: null,
    payment: "idle",
    paymentErrorCode: null,
    confirmation: null,
    corporate: null,
  };
}

const trip = {
  ...initialJourney.draft.trip,
  pickup: "Airport",
  destination: "Hotel",
  date: "2028-02-29",
  time: "09:00",
};

const sampleQuote: VehicleQuote = {
  classId: "executive-sedan",
  modelId: "mercedes-e-class",
  modelName: "Mercedes-Benz E-Class",
  amount: 120,
  currency: "USD",
  pricingKind: "fixedPackage",
};

const ready: Journey = {
  ...emptyCheckout(),
  step: "trip",
  draft: {
    trip,
    packageId: "pyramids",
    vehicle: {
      kind: "model",
      classId: "executive-sedan",
      modelId: "mercedes-e-class",
    },
    quote: sampleQuote,
  },
};

describe("booking journey", () => {
  it("guards both boundaries and keeps the draft on return", () => {
    expect(journeyReducer(initialJourney, { type: "next" })).toEqual(
      initialJourney,
    );
    expect(journeyReducer(initialJourney, { type: "back" })).toEqual(
      initialJourney,
    );
    const next = journeyReducer(ready, { type: "next" });
    expect(next.step).toBe("vehicle");
    const gateway = journeyReducer(next, { type: "next" });
    expect(gateway.step).toBe("gateway");
    const missing = { ...next, draft: { trip } };
    expect(journeyReducer(missing, { type: "next" })).toEqual(missing);
    const signed = journeyReducer(gateway, {
      type: "access",
      access: { kind: "customer", email: "demo@example.com" },
    });
    expect(signed.draft.quote).toEqual(sampleQuote);
    expect(
      journeyReducer(journeyReducer(signed, { type: "back" }), {
        type: "next",
      }),
    ).toEqual(signed);
    expect(journeyReducer(signed, { type: "next" })).toEqual(signed);
    expect(journeyReducer(next, { type: "back" })).toEqual(ready);
  });

  it("preserves a separate booking contact when a guest signs in", () => {
    const gateway = journeyReducer(
      { ...ready, step: "vehicle" },
      { type: "next" },
    );
    const guest = journeyReducer(gateway, {
      type: "access",
      access: { kind: "guest" },
    });
    const details = journeyReducer(guest, {
      type: "details",
      details: { ...guest.draft.details!, email: "contact@example.com" },
    });
    const customer = journeyReducer(journeyReducer(details, { type: "back" }), {
      type: "access",
      access: { kind: "customer", email: "customer@example.com" },
    });
    expect(customer.draft.details?.email).toBe("contact@example.com");
  });
  it("drops a scheduled model and quote on timing change but retains schedule inputs and package context", () => {
    const edited = journeyReducer(ready, {
      type: "edit",
      changes: { timing: "onDemand" },
    });
    expect(edited.draft.vehicle).toBeUndefined();
    expect(edited.draft.quote).toBeUndefined();
    expect(edited.draft.packageId).toBe("pyramids");
    expect(edited.draft.trip).toEqual({ ...trip, timing: "onDemand" });
  });

  it.each([
    { pickup: "Port" },
    { destination: "Port" },
    { date: "2028-03-01" },
    { time: "10:00" },
    { passengers: "2" },
    { luggage: "1" },
    { service: "hourly" as const },
  ])("invalidates a class and quote on %o", (changes) => {
    const selected: Journey = {
      ...emptyCheckout(),
      step: "vehicle",
      draft: {
        trip,
        vehicle: { kind: "class", classId: "executive-sedan" },
        quote: {
          classId: "executive-sedan",
          amount: 110,
          currency: "USD",
          pricingKind: "customQuote",
        },
      },
    };
    const edited = journeyReducer(selected, { type: "edit", changes });
    expect(edited.step).toBe("trip");
    expect(edited.draft.vehicle).toBeUndefined();
    expect(edited.draft.quote).toBeUndefined();
  });

  it("keeps a selection on unchanged and inactive input", () => {
    expect(
      journeyReducer(ready, {
        type: "edit",
        changes: { pickup: trip.pickup, hours: "2" },
      }).draft.vehicle,
    ).toEqual(ready.draft.vehicle);
  });

  it("hydrates search and package handoffs cleanly", () => {
    const fromSearch = journeyReducer(initialJourney, {
      type: "hydrate",
      handoff: {
        kind: "search",
        trip: {
          service: "hourly",
          pickup: "Zamalek",
          hours: "4",
          date: "2026-12-22",
          time: "14:00",
        },
      },
    });
    expect(fromSearch.draft.packageId).toBeUndefined();
    expect(fromSearch.draft.trip.service).toBe("hourly");
    expect(fromSearch.draft.trip.pickup).toBe("Zamalek");
    expect(fromSearch.draft.trip.hours).toBe("4");

    const fromPackage = journeyReducer(fromSearch, {
      type: "hydrate",
      handoff: { kind: "package", packageId: "alexandria" },
      packageDestination: "Alexandria",
    });
    expect(fromPackage.draft.packageId).toBe("alexandria");
    expect(fromPackage.draft.trip.service).toBe("pointToPoint");
    expect(fromPackage.draft.trip.destination).toBe("Alexandria");

    const cleared = journeyReducer(fromPackage, { type: "clearPackage" });
    expect(cleared.draft.packageId).toBeUndefined();

    // Editing destination invalidates package context and any fixed-package quote
    const withQuote: Journey = {
      ...emptyCheckout(),
      step: "vehicle",
      draft: {
        ...fromPackage.draft,
        vehicle: { kind: "class", classId: "executive-sedan" },
        quote: sampleQuote,
      },
    };
    const editedDestination = journeyReducer(withQuote, {
      type: "edit",
      changes: { destination: "Custom Destination" },
    });
    expect(editedDestination.step).toBe("trip");
    expect(editedDestination.draft.packageId).toBeUndefined();
    expect(editedDestination.draft.vehicle).toBeUndefined();
    expect(editedDestination.draft.quote).toBeUndefined();
  });

  it("enforces eligibility rules on vehicle selection", () => {
    const onVehicle: Journey = {
      ...emptyCheckout(),
      step: "vehicle",
      draft: { trip },
    };

    const selectedModel = journeyReducer(onVehicle, {
      type: "selectVehicle",
      selection: {
        kind: "model",
        classId: "executive-sedan",
        modelId: "mercedes-e-class",
      },
      quote: sampleQuote,
      available: true,
      eligibleForCapacity: true,
    });
    expect(selectedModel.draft.vehicle).toEqual({
      kind: "model",
      classId: "executive-sedan",
      modelId: "mercedes-e-class",
    });
    expect(selectedModel.draft.quote).toEqual(sampleQuote);

    // On-demand rejects specific model selection
    const onDemandVehicle: Journey = {
      ...emptyCheckout(),
      step: "vehicle",
      draft: { trip: { ...trip, timing: "onDemand" } },
    };
    expect(
      journeyReducer(onDemandVehicle, {
        type: "selectVehicle",
        selection: {
          kind: "model",
          classId: "executive-sedan",
          modelId: "mercedes-e-class",
        },
        quote: sampleQuote,
        available: true,
        eligibleForCapacity: true,
      }),
    ).toEqual(onDemandVehicle);

    // Rejects unavailable or capacity-ineligible selection
    expect(
      journeyReducer(onVehicle, {
        type: "selectVehicle",
        selection: { kind: "class", classId: "executive-sedan" },
        quote: sampleQuote,
        available: true,
        eligibleForCapacity: false,
      }),
    ).toEqual(onVehicle);
  });

  it.each([
    { pickup: " " },
    { destination: " " },
    { date: "2027-02-29" },
    { time: "24:00" },
    { passengers: "0" },
    { passengers: "1.5" },
    { luggage: "-1" },
    { luggage: "" },
  ])("blocks invalid fields %o", (changes) => {
    const state = journeyReducer(ready, { type: "edit", changes });
    expect(journeyReducer(state, { type: "next" }).step).toBe("trip");
  });

  it("requires only applicable fields for hourly on-demand trips", () => {
    const hourly = {
      ...initialJourney.draft.trip,
      service: "hourly" as const,
      timing: "onDemand" as const,
      pickup: "Hotel",
    };
    expect(validateTrip(hourly)).toEqual({ hours: "required" });
    expect(validateTrip({ ...hourly, hours: "-1" })).toEqual({
      hours: "positive",
    });
    expect(validateTrip({ ...hourly, hours: "2.5" })).toEqual({});
  });
});

describe("airport pickup context", () => {
  const details = {
    ...emptyDetails,
    name: "Contact",
    other: true,
    passengerName: "Passenger",
    airport: true,
    flight: "MS123",
  };
  const state = { ...ready, draft: { ...ready.draft, details } };
  it.each([
    [{ pickup: "Station" }, false],
    [{ date: "2028-03-01" }, true],
    [{ time: "10:00" }, true],
    [{ timing: "onDemand" }, true],
  ] as const)("discards stale flight data after %o", (changes, airport) => {
    const edited = journeyReducer(state, { type: "edit", changes });
    expect(edited.draft.details).toEqual({ ...details, airport, flight: "" });
    expect(edited.draft.quote).toBeUndefined();
    expect(edited.draft.vehicle).toBeUndefined();
  });
  it("keeps airport and flight details for unrelated edits", () => {
    const edited = journeyReducer(state, {
      type: "edit",
      changes: {
        pickup: " Airport ",
        destination: "Museum",
        passengers: "2",
        luggage: "1",
      },
    });
    expect(edited.draft.details).toEqual(details);
  });
});
