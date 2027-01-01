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

const fleet = {
  maxPassengers: 6,
  maxLuggage: 5,
  classes: [
    { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
    { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
    { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
  ],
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
    const next = journeyReducer(ready, {
      type: "next",
      fleetCapacity: fleet,
    });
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

  it("locks the booking contact email to the customer account when a guest signs in", () => {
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
    expect(customer.draft.details?.email).toBe("customer@example.com");
    expect(customer.draft.access).toEqual({
      kind: "customer",
      email: "customer@example.com",
    });
  });

  it("prevents customer details actions from changing the locked email and supports clean sign-out before review", () => {
    const gateway: Journey = { ...ready, step: "gateway" };
    const customer = journeyReducer(gateway, {
      type: "access",
      access: { kind: "customer", email: "customer@example.com" },
    });
    expect(customer.step).toBe("details");
    const tampered = journeyReducer(customer, {
      type: "details",
      details: { ...customer.draft.details!, email: "attacker@example.com" },
    });
    expect(tampered.draft.details?.email).toBe("customer@example.com");

    // syncSessionAccess also overrides stale guest emails.
    const staleGuest: Journey = {
      ...ready,
      step: "details",
      draft: {
        ...ready.draft,
        access: { kind: "guest" },
        details: { ...emptyDetails, email: "stale@example.com" },
      },
    };
    const synced = journeyReducer(staleGuest, {
      type: "syncSessionAccess",
      access: { kind: "customer", email: "session@example.com" },
    });
    expect(synced.draft.details?.email).toBe("session@example.com");
    expect(synced.draft.access).toEqual({
      kind: "customer",
      email: "session@example.com",
    });

    // Signing out before review cleanly returns to an editable guest draft.
    const signedOut = journeyReducer(tampered, { type: "clearSessionAccess" });
    expect(signedOut.draft.access).toEqual({ kind: "guest" });
    expect(signedOut.draft.details?.email).toBe("customer@example.com");
    const guestEdit = journeyReducer(signedOut, {
      type: "details",
      details: { ...signedOut.draft.details!, email: "edited@example.com" },
    });
    expect(guestEdit.draft.details?.email).toBe("edited@example.com");

    // Once the journey reaches review the draft is frozen against sign-out.
    const validCustomer = journeyReducer(customer, {
      type: "details",
      details: {
        ...customer.draft.details!,
        name: "Omar Hassan",
        phone: "+201001234567",
      },
    });
    const review = journeyReducer(validCustomer, { type: "next" });
    expect(review.step).toBe("review");
    expect(journeyReducer(review, { type: "clearSessionAccess" })).toEqual(
      review,
    );
  });

  it("skips the gateway when an authenticated session hydrates, overwrites stale guest contact, syncs profile updates, and freezes session access once a hold exists", () => {
    const gateway: Journey = { ...ready, step: "gateway" };
    const synced = journeyReducer(gateway, {
      type: "syncSessionAccess",
      access: {
        kind: "customer",
        email: "session@example.com",
        fullName: "Salma Mansour",
        phone: "+201001112222",
      },
    });
    expect(synced.step).toBe("details");
    expect(synced.draft.access).toEqual({
      kind: "customer",
      email: "session@example.com",
      fullName: "Salma Mansour",
      phone: "+201001112222",
    });
    expect(synced.draft.details).toMatchObject({
      name: "Salma Mansour",
      email: "session@example.com",
      phone: "+201001112222",
    });

    // Reducer enforces all locked fields against details tampering
    const tampered = journeyReducer(synced, {
      type: "details",
      details: {
        ...synced.draft.details!,
        name: "Tampered Name",
        phone: "+201099999999",
        email: "tampered@example.com",
      },
    });
    expect(tampered.draft.details).toMatchObject({
      name: "Salma Mansour",
      phone: "+201001112222",
      email: "session@example.com",
    });

    // Profile edit (name/phone updated) syncs immediately into locked contact fields
    const profileUpdated = journeyReducer(synced, {
      type: "syncSessionAccess",
      access: {
        kind: "customer",
        email: "session@example.com",
        fullName: "Salma El-Sherif",
        phone: "+201009998877",
      },
    });
    expect(profileUpdated.draft.details).toMatchObject({
      name: "Salma El-Sherif",
      phone: "+201009998877",
      email: "session@example.com",
    });

    // Clearing phone in profile unlocks phone and clears stale locked account phone
    const phoneCleared = journeyReducer(profileUpdated, {
      type: "syncSessionAccess",
      access: {
        kind: "customer",
        email: "session@example.com",
        fullName: "Salma El-Sherif",
        phone: null,
      },
    });
    expect(phoneCleared.draft.details?.phone).toBe("");
    const phoneEntered = journeyReducer(phoneCleared, {
      type: "details",
      details: { ...phoneCleared.draft.details!, phone: "+201005556677" },
    });
    expect(phoneEntered.draft.details?.phone).toBe("+201005556677");

    // Re-syncing the same authenticated identity is referentially stable.
    expect(
      journeyReducer(synced, {
        type: "syncSessionAccess",
        access: { kind: "customer", email: "session@example.com" },
      }),
    ).toBe(synced);

    // Switching from guest with stale inputs overwrites name, phone, and email
    const staleGuest: Journey = {
      ...ready,
      step: "details",
      draft: {
        ...ready.draft,
        access: { kind: "guest" },
        details: {
          ...emptyDetails,
          name: "Stale Guest",
          phone: "+201000000001",
          email: "guest@example.com",
        },
      },
    };
    const switched = journeyReducer(staleGuest, {
      type: "syncSessionAccess",
      access: {
        kind: "customer",
        email: "session@example.com",
        fullName: "Salma Mansour",
        phone: "+201001112222",
      },
    });
    expect(switched.draft.details).toMatchObject({
      name: "Salma Mansour",
      phone: "+201001112222",
      email: "session@example.com",
    });

    const inPayment: Journey = {
      ...ready,
      step: "payment",
      draft: {
        ...ready.draft,
        access: { kind: "guest" },
        details: {
          ...emptyDetails,
          name: "Omar Hassan",
          email: "guest@example.com",
          phone: "+201001234567",
        },
      },
      hold: {
        status: "active",
        holdId: "HLD-1",
        quote: sampleQuote,
        expiresAt: Date.now() + 600_000,
      },
      payment: "idle",
    };
    expect(
      journeyReducer(inPayment, {
        type: "syncSessionAccess",
        access: { kind: "customer", email: "session@example.com" },
      }),
    ).toBe(inPayment);
  });

  it("enforces fleet capacity inside the reducer next guard so Step 1 cannot be bypassed", () => {
    expect(
      journeyReducer(ready, { type: "next", fleetCapacity: fleet }).step,
    ).toBe("vehicle");

    const overloaded: Journey = {
      ...ready,
      draft: { ...ready.draft, trip: { ...trip, passengers: "999" } },
    };
    expect(
      journeyReducer(overloaded, { type: "next", fleetCapacity: fleet }),
    ).toEqual(overloaded);

    const nullFleet: Journey = {
      ...ready,
      draft: { ...ready.draft, trip: { ...trip, luggage: "999" } },
    };
    expect(
      journeyReducer(nullFleet, { type: "next", fleetCapacity: null }),
    ).toEqual(nullFleet);
    expect(
      journeyReducer(nullFleet, { type: "next", fleetCapacity: undefined }),
    ).toEqual(nullFleet);
    expect(
      journeyReducer(ready, { type: "next", fleetCapacity: null }),
    ).toEqual(ready);

    const nullFleetSameLocation: Journey = {
      ...ready,
      draft: {
        ...ready.draft,
        trip: { ...trip, destination: "  AIRPORT " },
      },
    };
    expect(
      journeyReducer(nullFleetSameLocation, {
        type: "next",
        fleetCapacity: null,
      }),
    ).toEqual(nullFleetSameLocation);

    const emptyCatalogFleet = {
      maxPassengers: 0,
      maxLuggage: 0,
      classes: [],
    };
    expect(
      journeyReducer(ready, {
        type: "next",
        fleetCapacity: emptyCatalogFleet,
      }),
    ).toEqual(ready);

    const sameLocation: Journey = {
      ...ready,
      draft: {
        ...ready.draft,
        trip: { ...trip, destination: "  AIRPORT " },
      },
    };
    expect(
      journeyReducer(sameLocation, { type: "next", fleetCapacity: fleet }),
    ).toEqual(sameLocation);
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
      packagePickup: "Cairo Airport",
      packageDestination: "Alexandria",
    });
    expect(fromPackage.draft.packageId).toBe("alexandria");
    expect(fromPackage.draft.trip.service).toBe("pointToPoint");
    expect(fromPackage.draft.trip.pickup).toBe("Cairo Airport");
    expect(fromPackage.draft.trip.destination).toBe("Alexandria");

    // Refining pickup preserves the fixed-package context
    const editedPickup = journeyReducer(fromPackage, {
      type: "edit",
      changes: { pickup: "Cairo Airport Terminal 3" },
    });
    expect(editedPickup.draft.packageId).toBe("alexandria");
    expect(editedPickup.draft.trip.pickup).toBe("Cairo Airport Terminal 3");
    expect(editedPickup.draft.trip.destination).toBe("Alexandria");

    // Clearing package drops packageId while preserving both route endpoints
    const cleared = journeyReducer(fromPackage, { type: "clearPackage" });
    expect(cleared.draft.packageId).toBeUndefined();
    expect(cleared.draft.trip.pickup).toBe("Cairo Airport");
    expect(cleared.draft.trip.destination).toBe("Alexandria");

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
    expect(
      journeyReducer(state, { type: "next", fleetCapacity: fleet }).step,
    ).toBe("trip");
  });

  it("requires only applicable fields for hourly on-demand trips", () => {
    const hourly = {
      ...initialJourney.draft.trip,
      service: "hourly" as const,
      timing: "onDemand" as const,
      pickup: "Hotel",
    };
    expect(validateTrip(hourly, undefined, fleet)).toEqual({
      hours: "required",
    });
    expect(validateTrip({ ...hourly, hours: "-1" }, undefined, fleet)).toEqual({
      hours: "positive",
    });
    expect(validateTrip({ ...hourly, hours: "2.5" }, undefined, fleet)).toEqual(
      {},
    );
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
