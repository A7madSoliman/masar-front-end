// @vitest-environment jsdom
import { useEffect } from "react";
import { act, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { useBookingJourney } from "../hooks/use-booking-journey";
import { emptyDetails } from "../model/identity";
import type {
  BookingHold,
  RevalidateBookingInput,
  RevalidationResult,
} from "../model/checkout";
import { testFleetCapacity } from "./booking-journey.test-helpers";

type Services = NonNullable<
  Parameters<typeof useBookingJourney>[0]["services"]
>;

let currentJourney!: ReturnType<typeof useBookingJourney>;

function Harness({
  services,
  onJourney,
}: {
  services: Services;
  onJourney: (journey: ReturnType<typeof useBookingJourney>) => void;
}) {
  const journey = useBookingJourney({
    labels: en.deferred.booking.journey,
    locale: "en",
    services,
  });
  useEffect(() => {
    onJourney(journey);
  }, [journey, onJourney]);
  return <span data-testid="journey-step">{journey.step}</span>;
}

function quoteFor(input: RevalidateBookingInput) {
  return input.quote;
}

const revalidate = vi.fn(
  async (input: RevalidateBookingInput): Promise<RevalidationResult> => ({
    status: "valid",
    quote: quoteFor(input),
  }),
);

function makeHold(
  input: RevalidateBookingInput,
  holdId: string,
  guestHoldToken: string,
): BookingHold {
  return {
    holdId,
    quote: input.quote,
    expiresAt: Date.now() + 600_000,
    guestHoldToken,
    quotedFareCents: Math.round(input.quote.amount * 100),
    scope: "personal",
    organizationId: null,
  };
}

async function advanceToReview(services: Services) {
  const captureJourney = (journey: ReturnType<typeof useBookingJourney>) => {
    currentJourney = journey;
  };
  const view = render(
    <Harness services={services} onJourney={captureJourney} />,
  );
  act(() => {
    currentJourney.dispatch({
      type: "edit",
      changes: {
        service: "pointToPoint",
        timing: "onDemand",
        pickup: "Airport",
        destination: "Hotel",
        passengers: "1",
        luggage: "0",
      },
    });
  });
  act(() => {
    currentJourney.dispatch({
      type: "next",
      fleetCapacity: testFleetCapacity,
    });
  });
  expect(currentJourney.step).toBe("vehicle");
  act(() => {
    currentJourney.dispatch({
      type: "selectVehicle",
      selection: { kind: "class", classId: "executive-sedan" },
      quote: {
        classId: "executive-sedan",
        amount: 100,
        currency: "USD",
        pricingKind: "customQuote",
      },
      available: true,
      eligibleForCapacity: true,
    });
  });
  act(() => {
    currentJourney.dispatch({ type: "next" });
  });
  expect(currentJourney.step).toBe("gateway");
  act(() => {
    currentJourney.dispatch({ type: "access", access: { kind: "guest" } });
  });
  expect(currentJourney.step).toBe("details");
  act(() => {
    currentJourney.dispatch({
      type: "details",
      details: {
        ...emptyDetails,
        name: "Omar Hassan",
        phone: "+201001234567",
        email: "omar@example.com",
      },
    });
  });
  act(() => {
    currentJourney.dispatch({ type: "next" });
  });
  expect(currentJourney.step).toBe("review");
  await waitFor(() => {
    expect(currentJourney.revalidation.status).toBe("valid");
  });
  return view;
}

function deferredCreateHold() {
  let resolve!: (hold: BookingHold) => void;
  const createHold = vi.fn(
    () =>
      new Promise<BookingHold>((res) => {
        resolve = res;
      }),
  );
  return {
    createHold,
    resolve: (hold: BookingHold) => resolve(hold),
  };
}

describe("BookingJourney hold race hardening", () => {
  it("releases an orphaned createHold response when the step changes before it resolves", async () => {
    const deferred = deferredCreateHold();
    const releaseHold = vi.fn().mockResolvedValue("released");
    const view = await advanceToReview({
      revalidate,
      createHold: deferred.createHold,
      releaseHold,
    });

    let holdPromise!: Promise<void>;
    act(() => {
      holdPromise = currentJourney.handleCreateHold();
    });
    expect(deferred.createHold).toHaveBeenCalledTimes(1);

    act(() => {
      currentJourney.dispatch({ type: "back" });
    });
    await waitFor(() => {
      expect(currentJourney.step).toBe("details");
    });

    const hold = makeHold(
      {
        trip: currentJourney.trip,
        vehicle: { kind: "class", classId: "executive-sedan" },
        quote: {
          classId: "executive-sedan",
          amount: 100,
          currency: "USD",
          pricingKind: "customQuote",
        },
      },
      "HLD-ORPHAN-STEP",
      "guest-orphan-step",
    );
    await act(async () => {
      deferred.resolve(hold);
      await holdPromise;
    });

    expect(releaseHold).toHaveBeenCalledWith(
      "HLD-ORPHAN-STEP",
      "guest-orphan-step",
      { keepalive: true },
    );
    expect(currentJourney.step).toBe("details");
    expect(currentJourney.hold).toBeNull();
    view.unmount();
  });

  it("releases an orphaned createHold response after unmount and never adopts it", async () => {
    const deferred = deferredCreateHold();
    const releaseHold = vi.fn().mockResolvedValue("released");
    const view = await advanceToReview({
      revalidate,
      createHold: deferred.createHold,
      releaseHold,
    });

    let holdPromise!: Promise<void>;
    act(() => {
      holdPromise = currentJourney.handleCreateHold();
    });
    view.unmount();

    const hold = makeHold(
      {
        trip: currentJourney.trip,
        vehicle: { kind: "class", classId: "executive-sedan" },
        quote: {
          classId: "executive-sedan",
          amount: 100,
          currency: "USD",
          pricingKind: "customQuote",
        },
      },
      "HLD-ORPHAN-UNMOUNT",
      "guest-orphan-unmount",
    );
    await act(async () => {
      deferred.resolve(hold);
      await holdPromise;
    });

    expect(releaseHold).toHaveBeenCalledWith(
      "HLD-ORPHAN-UNMOUNT",
      "guest-orphan-unmount",
      { keepalive: true },
    );
  });

  it("releases an orphaned renewHold response when the step changes before it resolves", async () => {
    let resolveRenew!: (hold: BookingHold) => void;
    let call = 0;
    const createHold = vi.fn(
      async (input: RevalidateBookingInput): Promise<BookingHold> => {
        call += 1;
        if (call === 1) {
          return {
            ...makeHold(input, "HLD-EXPIRED-STEP", "guest-expired-step"),
            expiresAt: Date.now() - 1_000,
          };
        }
        return new Promise<BookingHold>((resolve) => {
          resolveRenew = resolve;
        });
      },
    );
    const releaseHold = vi.fn().mockResolvedValue("released");
    await advanceToReview({ revalidate, createHold, releaseHold });

    let firstHoldPromise!: Promise<void>;
    act(() => {
      firstHoldPromise = currentJourney.handleCreateHold();
    });
    await act(async () => {
      await firstHoldPromise;
    });
    expect(currentJourney.step).toBe("payment");
    act(() => {
      currentJourney.dispatch({ type: "holdExpired" });
    });
    expect(currentJourney.hold?.status).toBe("expired");

    let renewPromise!: Promise<void>;
    act(() => {
      renewPromise = currentJourney.handleRenewHold();
    });
    expect(createHold).toHaveBeenCalledTimes(2);

    act(() => {
      currentJourney.dispatch({ type: "back" });
    });
    await waitFor(() => {
      expect(currentJourney.step).toBe("review");
    });

    await act(async () => {
      resolveRenew({
        holdId: "HLD-ORPHAN-RENEW-STEP",
        quote: {
          classId: "executive-sedan",
          amount: 100,
          currency: "USD",
          pricingKind: "customQuote",
        },
        expiresAt: Date.now() + 600_000,
        guestHoldToken: "guest-orphan-renew-step",
      });
      await renewPromise;
    });

    expect(releaseHold).toHaveBeenCalledWith(
      "HLD-ORPHAN-RENEW-STEP",
      "guest-orphan-renew-step",
      { keepalive: true },
    );
    expect(currentJourney.step).toBe("review");
    expect(currentJourney.hold).toBeNull();
  });

  it("releases an orphaned renewHold response after unmount and never adopts it", async () => {
    let resolveRenew!: (hold: BookingHold) => void;
    let call = 0;
    const createHold = vi.fn(
      async (input: RevalidateBookingInput): Promise<BookingHold> => {
        call += 1;
        if (call === 1) {
          return {
            ...makeHold(input, "HLD-EXPIRED-UNMOUNT", "guest-expired-unmount"),
            expiresAt: Date.now() - 1_000,
          };
        }
        return new Promise<BookingHold>((resolve) => {
          resolveRenew = resolve;
        });
      },
    );
    const releaseHold = vi.fn().mockResolvedValue("released");
    const view = await advanceToReview({
      revalidate,
      createHold,
      releaseHold,
    });

    let firstHoldPromise!: Promise<void>;
    act(() => {
      firstHoldPromise = currentJourney.handleCreateHold();
    });
    await act(async () => {
      await firstHoldPromise;
    });
    act(() => {
      currentJourney.dispatch({ type: "holdExpired" });
    });
    let renewPromise!: Promise<void>;
    act(() => {
      renewPromise = currentJourney.handleRenewHold();
    });
    view.unmount();

    await act(async () => {
      resolveRenew({
        holdId: "HLD-ORPHAN-RENEW-UNMOUNT",
        quote: {
          classId: "executive-sedan",
          amount: 100,
          currency: "USD",
          pricingKind: "customQuote",
        },
        expiresAt: Date.now() + 600_000,
        guestHoldToken: "guest-orphan-renew-unmount",
      });
      await renewPromise;
    });

    expect(releaseHold).toHaveBeenCalledWith(
      "HLD-ORPHAN-RENEW-UNMOUNT",
      "guest-orphan-renew-unmount",
      { keepalive: true },
    );
  });

  it("resets the createHold in-flight guard after rejection so the next attempt can succeed", async () => {
    let call = 0;
    const createHold = vi.fn(
      async (input: RevalidateBookingInput): Promise<BookingHold> => {
        call += 1;
        if (call === 1) {
          throw new Error("hold request failed");
        }
        return makeHold(input, "HLD-RETRY-OK", "guest-retry-ok");
      },
    );
    await advanceToReview({ revalidate, createHold });

    let failedPromise!: Promise<void>;
    act(() => {
      failedPromise = currentJourney.handleCreateHold();
    });
    await act(async () => {
      await failedPromise;
    });
    expect(currentJourney.revalidation.status).toBe("error");
    expect(currentJourney.holdCreating).toBe(false);

    act(() => {
      currentJourney.dispatch({ type: "revalidateStart" });
    });
    await waitFor(() => {
      expect(currentJourney.revalidation.status).toBe("valid");
    });

    let retryPromise!: Promise<void>;
    act(() => {
      retryPromise = currentJourney.handleCreateHold();
    });
    await act(async () => {
      await retryPromise;
    });
    expect(createHold).toHaveBeenCalledTimes(2);
    expect(currentJourney.holdCreating).toBe(false);
    expect(currentJourney.step).toBe("payment");
    expect(currentJourney.hold?.holdId).toBe("HLD-RETRY-OK");
  });

  it("resets the renewHold in-flight guard after rejection so a later renewal can succeed", async () => {
    let call = 0;
    const createHold = vi.fn(
      async (input: RevalidateBookingInput): Promise<BookingHold> => {
        call += 1;
        if (call === 1 || call === 3) {
          return {
            ...makeHold(
              input,
              `HLD-RENEW-EXPIRED-${call}`,
              `guest-renew-expired-${call}`,
            ),
            expiresAt: Date.now() - 1_000,
          };
        }
        if (call === 2) {
          throw new Error("renew request failed");
        }
        return makeHold(input, "HLD-RENEW-OK", "guest-renew-ok");
      },
    );
    await advanceToReview({ revalidate, createHold });

    let firstHoldPromise!: Promise<void>;
    act(() => {
      firstHoldPromise = currentJourney.handleCreateHold();
    });
    await act(async () => {
      await firstHoldPromise;
    });
    act(() => {
      currentJourney.dispatch({ type: "holdExpired" });
    });

    let failedRenew!: Promise<void>;
    act(() => {
      failedRenew = currentJourney.handleRenewHold();
    });
    await act(async () => {
      await failedRenew;
    });
    expect(currentJourney.revalidation.status).toBe("error");
    expect(currentJourney.renewingHold).toBe(false);

    act(() => {
      currentJourney.dispatch({ type: "revalidateStart" });
    });
    await waitFor(() => {
      expect(currentJourney.revalidation.status).toBe("valid");
    });
    let secondHoldPromise!: Promise<void>;
    act(() => {
      secondHoldPromise = currentJourney.handleCreateHold();
    });
    await act(async () => {
      await secondHoldPromise;
    });
    expect(currentJourney.step).toBe("payment");
    act(() => {
      currentJourney.dispatch({ type: "holdExpired" });
    });

    let retryRenew!: Promise<void>;
    act(() => {
      retryRenew = currentJourney.handleRenewHold();
    });
    await act(async () => {
      await retryRenew;
    });
    expect(createHold).toHaveBeenCalledTimes(4);
    expect(currentJourney.renewingHold).toBe(false);
    expect(currentJourney.hold?.holdId).toBe("HLD-RENEW-OK");
  });
});
