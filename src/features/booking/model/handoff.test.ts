import { describe, expect, it } from "vitest";
import {
  clearBookingHandoff,
  consumeBookingHandoff,
  stageBookingHandoff,
} from "./handoff";
import { initialJourney, journeyReducer } from "./journey";

const corporate = {
  kind: "corporate",
  organizationId: "org_nukhba_01",
  organizationName: "Nukhba Executive Group",
} as const;

describe("corporate booking handoff", () => {
  it("stages and consumes the corporate context exactly once", () => {
    stageBookingHandoff(corporate);

    expect(consumeBookingHandoff()).toEqual(corporate);
    expect(consumeBookingHandoff()).toBeNull();
  });

  it("drops a staged handoff when the corporate session signs out", () => {
    stageBookingHandoff(corporate);
    clearBookingHandoff();

    expect(consumeBookingHandoff()).toBeNull();
  });

  it("hydrates the journey with corporate context and keeps it across a new booking", () => {
    const hydrated = journeyReducer(initialJourney, {
      type: "hydrate",
      handoff: corporate,
    });

    expect(hydrated.step).toBe("trip");
    expect(hydrated.corporate).toEqual({
      organizationId: "org_nukhba_01",
      organizationName: "Nukhba Executive Group",
    });
    expect(hydrated.draft.packageId).toBeUndefined();
    expect(hydrated.draft.quote).toBeUndefined();

    expect(journeyReducer(hydrated, { type: "newBooking" }).corporate).toEqual(
      hydrated.corporate,
    );
  });

  it("replaces corporate context with a plain search handoff", () => {
    const hydrated = journeyReducer(initialJourney, {
      type: "hydrate",
      handoff: corporate,
    });
    const searched = journeyReducer(hydrated, {
      type: "hydrate",
      handoff: {
        kind: "search",
        trip: { service: "pointToPoint", pickup: "Airport" },
      },
    });

    expect(searched.corporate).toBeNull();
    expect(searched.draft.trip.pickup).toBe("Airport");
  });
});
