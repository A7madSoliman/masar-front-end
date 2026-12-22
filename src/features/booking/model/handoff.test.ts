import { describe, expect, it } from "vitest";
import {
  buildSearchHandoff,
  clearBookingHandoff,
  consumeBookingHandoff,
  parseValidHours,
  stageBookingHandoff,
} from "./handoff";
import { initialJourney, journeyReducer } from "./journey";

describe("booking handoff", () => {
  it("stages and consumes a one-shot in-memory handoff", () => {
    stageBookingHandoff({ kind: "package", packageId: "pyramids" });
    expect(consumeBookingHandoff()).toEqual({
      kind: "package",
      packageId: "pyramids",
    });
    expect(consumeBookingHandoff()).toBeNull();
  });

  it("extracts valid positive hour counts", () => {
    expect(parseValidHours("4")).toBe("4");
    expect(parseValidHours("6 hours")).toBe("6");
    expect(parseValidHours("2.5 hrs")).toBe("2.5");
    expect(parseValidHours("0")).toBe("");
    expect(parseValidHours("-2")).toBe("");
    expect(parseValidHours("invalid")).toBe("");
  });

  it("carries only valid search fields and omits empty or invalid values", () => {
    expect(
      buildSearchHandoff({
        service: "pointToPoint",
        pickup: "  Cairo Airport  ",
        destination: "",
        hours: "4",
        date: "2026-12-20",
        time: "09:00",
      }),
    ).toEqual({
      kind: "search",
      trip: {
        service: "pointToPoint",
        pickup: "Cairo Airport",
        date: "2026-12-20",
        time: "09:00",
      },
    });

    expect(
      buildSearchHandoff({
        service: "hourly",
        pickup: "Maadi",
        destination: "Ignored",
        hours: "6 hours",
        date: "2026-02-31",
        time: "99:99",
      }),
    ).toEqual({
      kind: "search",
      trip: {
        service: "hourly",
        pickup: "Maadi",
        hours: "6",
      },
    });
  });
});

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
