import { describe, expect, it } from "vitest";
import {
  BookingHoldRejectedError,
  SIMULATED_HOLD_DURATION_MS,
  SIMULATED_PRICE_DECREASE,
  SIMULATED_PRICE_INCREASE,
  createBookingHold,
  releaseSimulatedHold,
  revalidateBookingQuote,
  submitSimulatedPayment,
  type CreateBookingHoldInput,
  type RevalidateBookingInput,
} from "./checkout";
import type { Details } from "./identity";
import type { Trip, VehicleQuote, VehicleSelection } from "./journey";
import {
  buildVehicleSearchQuery,
  evaluateSimulatedVehicleSearch,
} from "./vehicle-search";

const baseTrip: Trip = {
  service: "pointToPoint",
  timing: "scheduled",
  pickup: "Cairo Airport",
  destination: "Zamalek",
  hours: "",
  date: "2026-12-20",
  time: "09:00",
  passengers: "1",
  luggage: "0",
};

const baseDetails: Details = {
  name: "Omar Hassan",
  phone: "+201001234567",
  email: "omar@example.com",
  other: false,
  passengerName: "",
  passengerPhone: "",
  airport: false,
  flight: "",
};

function baseSelection(
  overrides: { trip?: Partial<Trip>; details?: Partial<Details> } = {},
): RevalidateBookingInput {
  const trip = { ...baseTrip, ...overrides.trip };
  const search = evaluateSimulatedVehicleSearch(buildVehicleSearchQuery(trip));
  if (search.status !== "ready" || !search.classes[0]) {
    throw new Error("Base simulated search must be ready");
  }
  const vehicleClass = search.classes[0];
  const vehicle: VehicleSelection = {
    kind: "class",
    classId: vehicleClass.id,
  };
  const quote: VehicleQuote = {
    classId: vehicleClass.id,
    amount: vehicleClass.amount,
    currency: vehicleClass.currency,
    pricingKind: vehicleClass.pricingKind,
  };
  return {
    trip,
    vehicle,
    quote,
    details: { ...baseDetails, ...overrides.details },
  };
}

function baseHoldInput(
  overrides: { trip?: Partial<Trip>; details?: Partial<Details> } = {},
): CreateBookingHoldInput {
  const selection = baseSelection(overrides);
  return {
    ...selection,
    details: selection.details as Details,
    access: { kind: "guest" },
    expectedTotal: selection.quote.amount,
  };
}

describe("revalidateBookingQuote simulation", () => {
  it("returns deterministic valid quotes for matching selections", async () => {
    const input = baseSelection();
    const first = await revalidateBookingQuote(input, { delayMs: 0 });
    const second = await revalidateBookingQuote(input, { delayMs: 0 });
    expect(first).toEqual({ status: "valid", quote: input.quote });
    expect(second).toEqual(first);
    expect(first).toEqual(second);
  });

  it("reports price increases and decreases relative to the supplied quote", async () => {
    const base = baseSelection();
    const increasedInput = baseSelection({
      trip: { pickup: "Cairo Airport SIMULATE_PRICE_CHANGE" },
    });
    const increased = await revalidateBookingQuote(increasedInput, {
      delayMs: 0,
    });
    const increasedQuote = {
      ...increasedInput.quote,
      amount: increasedInput.quote.amount + SIMULATED_PRICE_INCREASE,
    };
    expect(increased).toEqual({
      status: "priceChanged",
      previousQuote: increasedInput.quote,
      updatedQuote: increasedQuote,
    });

    const rechecked = await revalidateBookingQuote(
      { ...increasedInput, quote: increasedQuote },
      { delayMs: 0 },
    );
    expect(rechecked).toEqual({ status: "valid", quote: increasedQuote });

    const decreasedInput = baseSelection({
      details: { name: "SIMULATE_PRICE_DROP Client" },
    });
    const decreased = await revalidateBookingQuote(decreasedInput, {
      delayMs: 0,
    });
    expect(decreased).toEqual({
      status: "priceChanged",
      previousQuote: decreasedInput.quote,
      updatedQuote: {
        ...decreasedInput.quote,
        amount: decreasedInput.quote.amount - SIMULATED_PRICE_DECREASE,
      },
    });
    expect(base.quote.amount).toBeGreaterThan(0);
  });

  it("supports deterministic unavailable and error triggers", async () => {
    const base = baseSelection();
    expect(
      await revalidateBookingQuote(
        {
          ...base,
          details: { ...baseDetails, name: "NO_AVAILABILITY Client" },
        },
        { delayMs: 0 },
      ),
    ).toEqual({ status: "unavailable" });
    expect(
      await revalidateBookingQuote(
        { ...base, details: { ...baseDetails, name: "SIMULATE_ERROR Client" } },
        { delayMs: 0 },
      ),
    ).toEqual({ status: "error" });
    expect(
      await revalidateBookingQuote(
        {
          ...base,
          vehicle: {
            kind: "model",
            classId: "executive-sedan",
            modelId: "unknown",
          },
        },
        { delayMs: 0 },
      ),
    ).toEqual({ status: "unavailable" });
  });
});

describe("createBookingHold simulation", () => {
  it("creates an expiring hold with the current quote and frozen snapshot", async () => {
    const input = baseHoldInput();
    const now = 1_700_000_000_000;
    const hold = await createBookingHold(input, {
      delayMs: 0,
      now: () => now,
      holdDurationMs: 90_000,
    });
    expect(hold.holdId).toMatch(/^HLD-\d+$/);
    expect(hold.quote).toEqual(input.quote);
    expect(hold.expiresAt).toBe(now + 90_000);
    expect(Object.isFrozen(hold)).toBe(true);
    expect(Object.isFrozen(hold.quote)).toBe(true);

    const defaultDurationHold = await createBookingHold(baseHoldInput(), {
      delayMs: 0,
      now: () => now,
    });
    expect(defaultDurationHold.expiresAt).toBe(
      now + SIMULATED_HOLD_DURATION_MS,
    );
  });

  it("rejects cleanly when expected total, price, availability, or service drifts", async () => {
    const input = baseHoldInput();
    await expect(
      createBookingHold(
        { ...input, expectedTotal: input.quote.amount - 5 },
        { delayMs: 0 },
      ),
    ).rejects.toMatchObject({
      name: "BookingHoldRejectedError",
      result: {
        status: "priceChanged",
        previousQuote: { amount: input.quote.amount - 5 },
        updatedQuote: input.quote,
      },
    });

    const priceChanged = baseHoldInput({
      trip: { pickup: "Cairo Airport SIMULATE_PRICE_CHANGE" },
    });
    let driftError: unknown;
    try {
      await createBookingHold(priceChanged, { delayMs: 0 });
    } catch (error) {
      driftError = error;
    }
    expect(driftError).toBeInstanceOf(BookingHoldRejectedError);
    if (driftError instanceof BookingHoldRejectedError) {
      expect(driftError.result.status).toBe("priceChanged");
      if (driftError.result.status === "priceChanged") {
        expect(driftError.result.updatedQuote.amount).toBe(
          priceChanged.quote.amount + SIMULATED_PRICE_INCREASE,
        );
      }
    }
    const acceptedHold = await createBookingHold(
      {
        ...priceChanged,
        quote: {
          ...priceChanged.quote,
          amount: priceChanged.quote.amount + SIMULATED_PRICE_INCREASE,
        },
        expectedTotal: priceChanged.quote.amount + SIMULATED_PRICE_INCREASE,
      },
      { delayMs: 0 },
    );
    expect(acceptedHold.quote.amount).toBe(
      priceChanged.quote.amount + SIMULATED_PRICE_INCREASE,
    );

    await expect(
      createBookingHold(
        baseHoldInput({ details: { name: "NO_AVAILABILITY Client" } }),
        { delayMs: 0 },
      ),
    ).rejects.toMatchObject({ result: { status: "unavailable" } });
    await expect(
      createBookingHold(
        baseHoldInput({ details: { name: "SIMULATE_ERROR Client" } }),
        { delayMs: 0 },
      ),
    ).rejects.toMatchObject({ result: { status: "error" } });
  });
});

describe("submitSimulatedPayment simulation", () => {
  it("returns an immutable confirmed booking with a frozen snapshot and reference", async () => {
    const input = baseHoldInput();
    const now = 1_700_000_000_000;
    const hold = await createBookingHold(input, { delayMs: 0, now: () => now });
    // Mutating the caller draft after hold creation must not affect the snapshot.
    const mutableTrip = { ...input.trip };
    const mutableDetails = { ...baseDetails };
    const holdFromMutable = await createBookingHold(
      { ...input, trip: mutableTrip, details: mutableDetails },
      { delayMs: 0, now: () => now },
    );
    mutableTrip.pickup = "Changed Later";
    mutableDetails.name = "Changed Later";

    const result = await submitSimulatedPayment(
      {
        holdId: holdFromMutable.holdId,
        idempotencyKey: "idem-1",
        outcome: "success",
      },
      { delayMs: 0, now: () => now + 1000 },
    );
    expect(result.status).toBe("paid");
    if (result.status !== "paid") return;
    expect(result.booking.bookingReference).toMatch(/^MSR-[A-Z0-9-]+$/);
    expect(result.booking.confirmedAt).toBe(new Date(now + 1000).toISOString());
    expect(result.booking.paymentStatus).toBe("paid");
    expect(result.booking.trip.pickup).toBe("Cairo Airport");
    expect(result.booking.passenger.name).toBe("Omar Hassan");
    expect(result.booking.quote).toEqual(hold.quote);
    expect(Object.isFrozen(result.booking)).toBe(true);
    expect(Object.isFrozen(result.booking.trip)).toBe(true);
    expect(Object.isFrozen(result.booking.vehicle)).toBe(true);
    expect(Object.isFrozen(result.booking.passenger)).toBe(true);
    expect(Object.isFrozen(result.booking.quote)).toBe(true);
  });

  it("is idempotent for a repeated hold and idempotency key", async () => {
    const input = baseHoldInput();
    const now = 1_700_000_000_000;
    const hold = await createBookingHold(input, {
      delayMs: 0,
      now: () => now,
      holdDurationMs: 1000,
    });
    const first = await submitSimulatedPayment(
      { holdId: hold.holdId, idempotencyKey: "same-key", outcome: "success" },
      { delayMs: 0, now: () => now + 50 },
    );
    const repeated = await submitSimulatedPayment(
      { holdId: hold.holdId, idempotencyKey: "same-key", outcome: "success" },
      { delayMs: 0, now: () => now + 5000 },
    );
    expect(repeated).toEqual(first);
    if (repeated.status === "paid" && first.status === "paid") {
      expect(repeated.booking).toBe(first.booking);
    }
    const otherKey = await submitSimulatedPayment(
      { holdId: hold.holdId, idempotencyKey: "other-key", outcome: "success" },
      { delayMs: 0, now: () => now + 5000 },
    );
    expect(otherKey).toEqual({ status: "failed" });
  });

  it("keeps a hold intact after failure or cancellation so retry succeeds", async () => {
    const now = 1_700_000_000_000;
    const hold = await createBookingHold(baseHoldInput(), {
      delayMs: 0,
      now: () => now,
    });
    const failed = await submitSimulatedPayment(
      { holdId: hold.holdId, idempotencyKey: "failure-1", outcome: "failure" },
      { delayMs: 0, now: () => now + 1000 },
    );
    expect(failed).toEqual({ status: "failed" });
    const cancelled = await submitSimulatedPayment(
      {
        holdId: hold.holdId,
        idempotencyKey: "cancel-1",
        outcome: "cancellation",
      },
      { delayMs: 0, now: () => now + 2000 },
    );
    expect(cancelled).toEqual({ status: "cancelled" });
    const paid = await submitSimulatedPayment(
      { holdId: hold.holdId, idempotencyKey: "success-1", outcome: "success" },
      { delayMs: 0, now: () => now + 3000 },
    );
    expect(paid.status).toBe("paid");
  });

  it("returns explicit expired results for expired or released holds", async () => {
    const now = 1_700_000_000_000;
    const hold = await createBookingHold(baseHoldInput(), {
      delayMs: 0,
      now: () => now,
      holdDurationMs: 5000,
    });
    const expired = await submitSimulatedPayment(
      { holdId: hold.holdId, idempotencyKey: "late", outcome: "success" },
      { delayMs: 0, now: () => now + 5000 },
    );
    expect(expired).toEqual({ status: "expired" });
    await expect(
      submitSimulatedPayment(
        { holdId: hold.holdId, idempotencyKey: "retry", outcome: "success" },
        { delayMs: 0, now: () => now + 6000 },
      ),
    ).resolves.toEqual({ status: "expired" });

    const releasedHold = await createBookingHold(baseHoldInput(), {
      delayMs: 0,
      now: () => now,
    });
    releaseSimulatedHold(releasedHold.holdId);
    await expect(
      submitSimulatedPayment(
        {
          holdId: releasedHold.holdId,
          idempotencyKey: "released",
          outcome: "success",
        },
        { delayMs: 0, now: () => now + 1000 },
      ),
    ).resolves.toEqual({ status: "expired" });
  });
});
