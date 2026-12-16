import { describe, it, expect } from "vitest";
import {
  initialJourney,
  journeyReducer,
  validateTrip,
  type Journey,
} from "./journey";

const trip = {
  ...initialJourney.draft.trip,
  pickup: "Airport",
  destination: "Hotel",
  date: "2028-02-29",
  time: "09:00",
};
const ready: Journey = {
  step: "trip",
  draft: {
    trip,
    packageId: "transfer",
    vehicle: { kind: "model", modelId: "sample" },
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
    expect(journeyReducer(next, { type: "next" })).toEqual(next);
    expect(journeyReducer(next, { type: "back" })).toEqual(ready);
  });
  it("drops a scheduled model but retains schedule inputs and package context", () => {
    const edited = journeyReducer(ready, {
      type: "edit",
      changes: { timing: "onDemand" },
    });
    expect(edited.draft.vehicle).toBeUndefined();
    expect(edited.draft.packageId).toBe("transfer");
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
  ])("invalidates a class on %o", (changes) => {
    const selected: Journey = {
      step: "vehicle",
      draft: { trip, vehicle: { kind: "class", classId: "sample" } },
    };
    const edited = journeyReducer(selected, { type: "edit", changes });
    expect(edited.step).toBe("trip");
    expect(edited.draft.vehicle).toBeUndefined();
  });
  it("keeps a selection on unchanged and inactive input", () => {
    expect(
      journeyReducer(ready, {
        type: "edit",
        changes: { pickup: trip.pickup, hours: "2" },
      }).draft.vehicle,
    ).toEqual(ready.draft.vehicle);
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
