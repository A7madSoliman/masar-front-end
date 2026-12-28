import type { ConfirmedBooking } from "./checkout";
import { emptyDetails } from "./identity";
import { describe, it, expect } from "vitest";
import {
  initialJourney,
  journeyReducer,
  steps,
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

const validDetails = {
  ...emptyDetails,
  name: "Omar Hassan",
  phone: "+201001234567",
  email: "omar@example.com",
};

const sampleHold = {
  holdId: "HLD-000001",
  quote: sampleQuote,
  expiresAt: 1_800_000_000_000,
};

const sampleConfirmation: ConfirmedBooking = {
  bookingReference: "MSR-20261219-0001",
  confirmedAt: "2026-12-19T20:00:00.000Z",
  trip,
  vehicle: {
    kind: "model",
    classId: "executive-sedan",
    modelId: "mercedes-e-class",
  },
  passenger: validDetails,
  quote: sampleQuote,
  paymentStatus: "paid",
};

function atDetails(
  access: { kind: "guest" } | { kind: "customer"; email: string } = {
    kind: "guest",
  },
) {
  const gateway: Journey = { ...ready, step: "gateway" };
  const signed = journeyReducer(gateway, { type: "access", access });
  return journeyReducer(signed, { type: "details", details: validDetails });
}

function atReview() {
  return journeyReducer(atDetails(), { type: "next" });
}

function atPayment() {
  const revalidated = journeyReducer(atReview(), {
    type: "revalidateResult",
    result: { status: "valid", quote: sampleQuote },
  });
  return journeyReducer(revalidated, { type: "holdCreated", hold: sampleHold });
}

describe("checkout journey state machine", () => {
  it("exposes all seven steps in order", () => {
    expect(steps).toEqual([
      "trip",
      "vehicle",
      "gateway",
      "details",
      "review",
      "payment",
      "confirmation",
    ]);
  });

  it("validates details before entering review and never skips checkout states", () => {
    const invalidDetails = {
      ...atDetails(),
      step: "details" as const,
      draft: {
        ...atDetails().draft,
        details: { ...validDetails, email: "invalid" },
      },
    };
    expect(journeyReducer(invalidDetails, { type: "next" })).toEqual(
      invalidDetails,
    );

    const review = atReview();
    expect(review.step).toBe("review");
    expect(review.revalidation).toEqual({ status: "loading" });
    expect(review.hold).toBeNull();
    expect(review.payment).toBe("idle");
    expect(review.confirmation).toBeNull();

    expect(journeyReducer(review, { type: "next" })).toEqual(review);
    expect(
      journeyReducer(review, { type: "holdCreated", hold: sampleHold }),
    ).toEqual(review);
  });

  it("requires explicit acceptance for a price increase and auto-accepts a decrease", () => {
    const review = atReview();
    const increasedQuote = { ...sampleQuote, amount: sampleQuote.amount + 25 };
    const increased = journeyReducer(review, {
      type: "revalidateResult",
      result: {
        status: "priceChanged",
        previousQuote: sampleQuote,
        updatedQuote: increasedQuote,
      },
    });
    expect(increased.revalidation).toMatchObject({
      status: "priceChanged",
      accepted: false,
    });
    expect(increased.draft.quote).toEqual(sampleQuote);
    const rejectedHold = {
      holdId: sampleHold.holdId,
      quote: increasedQuote,
      expiresAt: sampleHold.expiresAt,
    };
    expect(
      journeyReducer(increased, { type: "holdCreated", hold: rejectedHold }),
    ).toEqual(increased);
    const accepted = journeyReducer(increased, {
      type: "acceptPriceChange",
      accepted: true,
    });
    expect(accepted.draft.quote).toEqual(increasedQuote);
    const held = journeyReducer(accepted, {
      type: "holdCreated",
      hold: rejectedHold,
    });
    expect(held.step).toBe("payment");
    expect(held.hold).toMatchObject({
      status: "active",
      quote: increasedQuote,
    });
    expect(held.draft.quote).toEqual(increasedQuote);

    const declined = journeyReducer(accepted, {
      type: "acceptPriceChange",
      accepted: false,
    });
    expect(declined.revalidation).toMatchObject({ accepted: false });
    expect(declined.draft.quote).toEqual(sampleQuote);

    const decreasedQuote = { ...sampleQuote, amount: sampleQuote.amount - 15 };
    const decreased = journeyReducer(review, {
      type: "revalidateResult",
      result: {
        status: "priceChanged",
        previousQuote: sampleQuote,
        updatedQuote: decreasedQuote,
      },
    });
    expect(decreased.revalidation).toMatchObject({
      status: "priceChanged",
      accepted: true,
    });
    expect(
      journeyReducer(decreased, {
        type: "holdCreated",
        hold: { ...sampleHold, quote: decreasedQuote },
      }).step,
    ).toBe("payment");
  });

  it("re-prompts for acceptance after leaving and re-entering review", () => {
    const review = atReview();
    const increasedQuote = {
      ...sampleQuote,
      amount: sampleQuote.amount + 25,
    };
    const increased = journeyReducer(review, {
      type: "revalidateResult",
      result: {
        status: "priceChanged",
        previousQuote: sampleQuote,
        updatedQuote: increasedQuote,
      },
    });
    expect(increased.revalidation).toMatchObject({
      status: "priceChanged",
      accepted: false,
    });
    expect(increased.draft.quote).toEqual(sampleQuote);

    const details = journeyReducer(increased, { type: "back" });
    expect(details.step).toBe("details");
    expect(details.draft.quote).toEqual(sampleQuote);
    const reentered = journeyReducer(details, { type: "next" });
    expect(reentered.step).toBe("review");
    expect(reentered.revalidation).toEqual({ status: "loading" });
    expect(reentered.draft.quote).toEqual(sampleQuote);

    const revalidated = journeyReducer(reentered, {
      type: "revalidateResult",
      result: {
        status: "priceChanged",
        previousQuote: sampleQuote,
        updatedQuote: increasedQuote,
      },
    });
    expect(revalidated.revalidation).toMatchObject({
      status: "priceChanged",
      accepted: false,
    });
    expect(revalidated.draft.quote).toEqual(sampleQuote);
    const hold = {
      holdId: sampleHold.holdId,
      quote: increasedQuote,
      expiresAt: sampleHold.expiresAt,
    };
    expect(journeyReducer(revalidated, { type: "holdCreated", hold })).toEqual(
      revalidated,
    );
  });

  it("handles unavailable and error revalidation states without creating a hold", () => {
    const review = atReview();
    for (const result of [
      { status: "unavailable" as const },
      { status: "error" as const },
    ]) {
      const next = journeyReducer(review, { type: "revalidateResult", result });
      expect(next.revalidation).toEqual({ status: result.status });
      expect(next.hold).toBeNull();
      expect(
        journeyReducer(next, { type: "holdCreated", hold: sampleHold }),
      ).toEqual(next);
    }
    const errored = journeyReducer(review, {
      type: "revalidateResult",
      result: { status: "error" },
    });
    expect(
      journeyReducer(errored, { type: "revalidateStart" }).revalidation,
    ).toEqual({ status: "loading" });
  });

  it("invalidates checkout state when trip, vehicle, or details are edited", () => {
    const payment = atPayment();
    const failed = journeyReducer(
      journeyReducer(payment, { type: "paymentStart" }),
      { type: "paymentFailed" },
    );
    const editedTrip = journeyReducer(failed, {
      type: "edit",
      changes: { pickup: "New Pickup" },
    });
    expect(editedTrip.step).toBe("trip");
    expect(editedTrip.revalidation).toEqual({ status: "idle" });
    expect(editedTrip.hold).toBeNull();
    expect(editedTrip.payment).toBe("idle");
    expect(editedTrip.confirmation).toBeNull();

    const staleVehicle = {
      ...atDetails(),
      step: "vehicle" as const,
      revalidation: { status: "valid" as const, quote: sampleQuote },
      hold: { ...sampleHold, status: "active" as const },
      payment: "cancelled" as const,
    };
    const selected = journeyReducer(staleVehicle, {
      type: "selectVehicle",
      selection: { kind: "class", classId: "executive-sedan" },
      quote: { ...sampleQuote, modelId: undefined, modelName: undefined },
      available: true,
      eligibleForCapacity: true,
    });
    expect(selected.revalidation).toEqual({ status: "idle" });
    expect(selected.hold).toBeNull();
    expect(selected.payment).toBe("idle");

    const staleDetails = {
      ...atDetails(),
      revalidation: { status: "valid" as const, quote: sampleQuote },
      hold: { ...sampleHold, status: "active" as const },
      payment: "failed" as const,
    };
    const editedDetails = journeyReducer(staleDetails, {
      type: "details",
      details: { ...validDetails, email: "new@example.com" },
    });
    expect(editedDetails.revalidation).toEqual({ status: "idle" });
    expect(editedDetails.hold).toBeNull();
    expect(editedDetails.payment).toBe("idle");
    expect(editedDetails.confirmation).toBeNull();
  });

  it("tracks hold expiry and keeps failed/cancelled holds intact for retry", () => {
    const payment = atPayment();
    const processing = journeyReducer(payment, { type: "paymentStart" });
    expect(processing.payment).toBe("processing");
    expect(journeyReducer(processing, { type: "paymentStart" })).toEqual(
      processing,
    );
    expect(journeyReducer(processing, { type: "back" })).toEqual(processing);
    expect(journeyReducer(processing, { type: "clearPackage" })).toEqual(
      processing,
    );

    const ignoredExpiry = journeyReducer(processing, { type: "holdExpired" });
    expect(ignoredExpiry).toEqual(processing);

    const failed = journeyReducer(processing, { type: "paymentFailed" });
    expect(failed.payment).toBe("failed");
    expect(failed.hold?.status).toBe("active");

    const cancelled = journeyReducer(
      journeyReducer(payment, { type: "paymentStart" }),
      { type: "paymentCancelled" },
    );
    expect(cancelled.payment).toBe("cancelled");
    expect(cancelled.hold?.status).toBe("active");

    const expired = journeyReducer(failed, { type: "holdExpired" });
    expect(expired.hold?.status).toBe("expired");
    expect(expired.payment).toBe("idle");
    expect(journeyReducer(expired, { type: "paymentStart" })).toEqual(expired);

    const renewed = journeyReducer(expired, {
      type: "holdCreated",
      hold: {
        ...sampleHold,
        holdId: "HLD-000002",
        expiresAt: 1_900_000_000_000,
      },
    });
    expect(renewed.step).toBe("payment");
    expect(renewed.hold).toMatchObject({
      status: "active",
      holdId: "HLD-000002",
    });
    expect(renewed.payment).toBe("idle");
  });

  it("returns to review without a hold when renewal is rejected", () => {
    const payment = atPayment();
    const expired = journeyReducer(payment, { type: "holdExpired" });
    const priceChanged = {
      ...sampleQuote,
      amount: sampleQuote.amount + 25,
    };
    const rejected = journeyReducer(expired, {
      type: "renewalRejected",
      result: {
        status: "priceChanged",
        previousQuote: sampleQuote,
        updatedQuote: priceChanged,
      },
    });
    expect(rejected.step).toBe("review");
    expect(rejected.hold).toBeNull();
    expect(rejected.payment).toBe("idle");
    expect(rejected.revalidation).toMatchObject({
      status: "priceChanged",
      accepted: false,
      updatedQuote: priceChanged,
    });
    expect(rejected.draft.quote).toEqual(sampleQuote);
    const accepted = journeyReducer(rejected, {
      type: "acceptPriceChange",
      accepted: true,
    });
    expect(accepted.draft.quote).toEqual(priceChanged);
  });

  it("guards confirmation and locks the journey once confirmed", () => {
    const payment = atPayment();
    expect(
      journeyReducer(payment, {
        type: "paymentConfirmed",
        confirmation: sampleConfirmation,
      }),
    ).toEqual(payment);

    const processing = journeyReducer(payment, { type: "paymentStart" });
    const confirmed = journeyReducer(processing, {
      type: "paymentConfirmed",
      confirmation: sampleConfirmation,
    });
    expect(confirmed.step).toBe("confirmation");
    expect(confirmed.confirmation).toBe(sampleConfirmation);
    expect(confirmed.hold?.status).toBe("consumed");
    expect(confirmed.payment).toBe("idle");

    for (const action of [
      { type: "back" as const },
      { type: "next" as const },
      { type: "edit" as const, changes: { pickup: "Elsewhere" } },
      { type: "clearPackage" as const },
    ]) {
      expect(journeyReducer(confirmed, action)).toEqual(confirmed);
    }

    const reset = journeyReducer(confirmed, { type: "newBooking" });
    expect(reset.step).toBe("trip");
    expect(reset.confirmation).toBeNull();
    expect(reset.hold).toBeNull();
    expect(reset.payment).toBe("idle");
    expect(reset.revalidation).toEqual({ status: "idle" });
    expect(reset.draft.access).toBeUndefined();
    expect(reset.draft.details).toBeUndefined();
  });

  it("preserves a signed-in customer session when starting a new booking", () => {
    const customerGateway: Journey = { ...ready, step: "gateway" };
    const signed = journeyReducer(customerGateway, {
      type: "access",
      access: { kind: "customer", email: "demo@example.com" },
    });
    const signedDetails = journeyReducer(signed, {
      type: "details",
      details: { ...validDetails, email: "contact@example.com" },
    });
    const review = journeyReducer(signedDetails, { type: "next" });
    const revalidated = journeyReducer(review, {
      type: "revalidateResult",
      result: { status: "valid", quote: { ...sampleQuote, amount: 145 } },
    });
    const payment = journeyReducer(revalidated, {
      type: "holdCreated",
      hold: { ...sampleHold, quote: { ...sampleQuote, amount: 145 } },
    });
    const confirmed = journeyReducer(
      journeyReducer(payment, { type: "paymentStart" }),
      { type: "paymentConfirmed", confirmation: sampleConfirmation },
    );
    const reset = journeyReducer(confirmed, { type: "newBooking" });
    expect(reset.step).toBe("trip");
    expect(reset.draft.access).toEqual({
      kind: "customer",
      email: "demo@example.com",
    });
    expect(reset.draft.details).toEqual({
      ...emptyDetails,
      email: "demo@example.com",
    });
    expect(reset.confirmation).toBeNull();
  });

  it("changes vehicle from review while preserving trip and passenger details", () => {
    const review = atReview();
    const changed = journeyReducer(review, { type: "changeVehicle" });
    expect(changed.step).toBe("vehicle");
    expect(changed.draft.vehicle).toBeUndefined();
    expect(changed.draft.quote).toBeUndefined();
    expect(changed.draft.trip).toEqual(review.draft.trip);
    expect(changed.draft.details).toEqual(review.draft.details);
    expect(changed.revalidation).toEqual({ status: "idle" });
    expect(changed.hold).toBeNull();
  });

  it("skips the gateway when a guest advances from vehicle selection again", () => {
    const vehicle: Journey = {
      ...ready,
      step: "vehicle",
      draft: {
        ...ready.draft,
        access: { kind: "guest" },
        details: { ...validDetails, email: "guest@example.com" },
      },
    };
    const advanced = journeyReducer(vehicle, { type: "next" });
    expect(advanced.step).toBe("details");
    expect(advanced.draft.details).toEqual(vehicle.draft.details);
    expect(advanced.revalidation).toEqual({ status: "idle" });

    const withoutDetails: Journey = {
      ...vehicle,
      draft: { ...vehicle.draft, details: undefined },
    };
    expect(
      journeyReducer(withoutDetails, { type: "next" }).draft.details,
    ).toEqual(emptyDetails);
  });

  it("opens the gateway from guest details and supports review quick edit actions", () => {
    const detailsState = atDetails();
    expect(detailsState.step).toBe("details");
    const gateway = journeyReducer(detailsState, { type: "openGateway" });
    expect(gateway.step).toBe("gateway");
    expect(gateway.gatewayReturnTo).toBe("details");
    expect(gateway.draft.access).toEqual({ kind: "guest" });
    expect(gateway.draft.details).toEqual(validDetails);
    expect(gateway.revalidation).toEqual({ status: "idle" });
    const backToDetails = journeyReducer(gateway, { type: "back" });
    expect(backToDetails.step).toBe("details");
    expect(backToDetails.gatewayReturnTo).toBeUndefined();
    expect(backToDetails.draft.access).toEqual({ kind: "guest" });
    expect(backToDetails.draft.details).toEqual(validDetails);
    expect(
      journeyReducer({ ...ready, step: "trip" }, { type: "openGateway" }),
    ).toEqual({ ...ready, step: "trip" });

    const review = atReview();
    const editTrip = journeyReducer(review, { type: "editTrip" });
    expect(editTrip.step).toBe("trip");
    expect(editTrip.draft.trip).toEqual(review.draft.trip);
    expect(editTrip.revalidation).toEqual({ status: "idle" });
    expect(editTrip.hold).toBeNull();

    const editDetails = journeyReducer(review, { type: "editDetails" });
    expect(editDetails.step).toBe("details");
    expect(editDetails.draft.details).toEqual(review.draft.details);
    expect(editDetails.revalidation).toEqual({ status: "idle" });
    expect(editDetails.hold).toBeNull();
    const reentered = journeyReducer(editDetails, { type: "next" });
    expect(reentered.step).toBe("review");
    expect(reentered.revalidation).toEqual({ status: "loading" });
  });

  it("drops the hold and reloads revalidation when backing out of payment", () => {
    const payment = atPayment();
    const back = journeyReducer(payment, { type: "back" });
    expect(back.step).toBe("review");
    expect(back.hold).toBeNull();
    expect(back.payment).toBe("idle");
    expect(back.revalidation).toEqual({ status: "loading" });
  });

  it("rejects scheduled pickups older than the 5-minute Cairo skew allowance and spring-forward DST gaps", () => {
    const nowMs = Date.parse("2028-07-10T09:00:00.000Z"); // 12:00 Africa/Cairo (+03:00)
    const pastTrip = { ...trip, date: "2028-07-10", time: "11:54" };
    const withinSkewTrip = { ...trip, date: "2028-07-10", time: "11:56" };
    const springForwardGap = { ...trip, date: "2028-04-28", time: "00:30" };
    expect(validateTrip(pastTrip, nowMs)).toEqual({ time: "scheduleInPast" });
    expect(validateTrip(withinSkewTrip, nowMs)).toEqual({});
    expect(
      validateTrip(springForwardGap, Date.parse("2028-04-01T00:00:00.000Z")),
    ).toEqual({ date: "invalidSchedule" });
  });

  it("locks back navigation and expiry during pending and reconciliationPending states and syncs hold expiry", () => {
    const payment = atPayment();
    const synced = journeyReducer(payment, {
      type: "holdSynced",
      holdId: sampleHold.holdId,
      expiresAt: 1_850_000_000_000,
    });
    expect(synced.hold?.expiresAt).toBe(1_850_000_000_000);

    // Restores an expired hold back to active when server reports an extended future expiry.
    const locallyExpired = journeyReducer(synced, { type: "holdExpired" });
    expect(locallyExpired.hold?.status).toBe("expired");
    const recovered = journeyReducer(locallyExpired, {
      type: "holdSynced",
      holdId: sampleHold.holdId,
      expiresAt: 1_860_000_000_000,
      nowMs: 1_859_000_000_000,
    });
    expect(recovered.hold).toMatchObject({
      status: "active",
      expiresAt: 1_860_000_000_000,
    });
    // Past synced expiry keeps the hold expired.
    expect(
      journeyReducer(locallyExpired, {
        type: "holdSynced",
        holdId: sampleHold.holdId,
        expiresAt: 1_858_000_000_000,
        nowMs: 1_859_000_000_000,
      }).hold?.status,
    ).toBe("expired");

    const processing = journeyReducer(synced, { type: "paymentStart" });
    const pending = journeyReducer(processing, {
      type: "paymentPending",
      errorCode: "PAYMENT_GATEWAY_UNAVAILABLE",
    });
    expect(pending.payment).toBe("pending");
    expect(journeyReducer(pending, { type: "back" })).toEqual(pending);
    expect(journeyReducer(pending, { type: "holdExpired" })).toEqual(pending);

    const reconciled = journeyReducer(processing, {
      type: "paymentPending",
      errorCode: "PAYMENT_RECONCILIATION_PENDING",
      reconciliationRequired: true,
    });
    expect(reconciled.payment).toBe("reconciliationPending");
    expect(journeyReducer(reconciled, { type: "paymentStart" })).toEqual(
      reconciled,
    );
    expect(journeyReducer(reconciled, { type: "back" })).toEqual(reconciled);
    expect(journeyReducer(reconciled, { type: "holdExpired" })).toEqual(
      reconciled,
    );
  });
});
