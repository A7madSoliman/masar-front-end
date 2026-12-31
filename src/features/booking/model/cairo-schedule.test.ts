import { describe, expect, it } from "vitest";
import {
  activeFields,
  areLocationsIdentical,
  evaluateTripCapacity,
  extractCairoIsoDate,
  extractCairoIsoTime,
  getCairoTodayDate,
  getDefaultCairoPickupDate,
  normalizeComparableLocation,
  parseCairoSchedule,
  SCHEDULED_AT_PAST_SKEW_MS,
  validateTrip,
  type FleetCapacity,
} from "./cairo-schedule";
import type { Trip } from "./trip";

const baseTrip: Trip = {
  service: "pointToPoint",
  timing: "scheduled",
  pickup: "Airport",
  destination: "Hotel",
  hours: "",
  date: "2028-07-10",
  time: "12:00",
  passengers: "1",
  luggage: "0",
};

const defaultFleet: FleetCapacity = {
  maxPassengers: 6,
  maxLuggage: 5,
  classes: [
    { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
    { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
    { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
  ],
};

describe("parseCairoSchedule", () => {
  it("resolves winter wall times at +02:00", () => {
    expect(parseCairoSchedule("2028-01-15", "10:30")).toEqual({
      epochMs: Date.UTC(2028, 0, 15, 8, 30),
      iso: "2028-01-15T10:30:00+02:00",
    });
  });

  it("resolves summer DST wall times at +03:00", () => {
    expect(parseCairoSchedule("2028-07-15", "10:30")).toEqual({
      epochMs: Date.UTC(2028, 6, 15, 7, 30),
      iso: "2028-07-15T10:30:00+03:00",
    });
  });

  it("rejects non-existent spring-forward DST gap wall times", () => {
    // Africa/Cairo springs forward on 2028-04-28 from 00:00 to 01:00.
    expect(parseCairoSchedule("2028-04-28", "00:00")).toBeNull();
    expect(parseCairoSchedule("2028-04-28", "00:30")).toBeNull();
    expect(parseCairoSchedule("2028-04-28", "00:59")).toBeNull();
    expect(parseCairoSchedule("2028-04-28", "01:00")).toEqual({
      epochMs: Date.UTC(2028, 3, 27, 22, 0),
      iso: "2028-04-28T01:00:00+03:00",
    });
  });

  it("resolves fall-back repeated wall times at the standard +02:00 offset", () => {
    // Africa/Cairo repeats 2028-10-26 23:00-23:59 when DST ends.
    expect(parseCairoSchedule("2028-10-26", "22:30")).toEqual({
      epochMs: Date.UTC(2028, 9, 26, 19, 30),
      iso: "2028-10-26T22:30:00+03:00",
    });
    expect(parseCairoSchedule("2028-10-26", "23:30")).toEqual({
      epochMs: Date.UTC(2028, 9, 26, 21, 30),
      iso: "2028-10-26T23:30:00+02:00",
    });
  });

  it("rejects malformed dates, times, and impossible calendar days", () => {
    expect(parseCairoSchedule("2028-02-30", "10:30")).toBeNull();
    expect(parseCairoSchedule("2028-13-01", "10:30")).toBeNull();
    expect(parseCairoSchedule("2028-7-10", "10:30")).toBeNull();
    expect(parseCairoSchedule("2028-07-10", "24:00")).toBeNull();
    expect(parseCairoSchedule("2028-07-10", "9:00")).toBeNull();
    expect(parseCairoSchedule("", "")).toBeNull();
  });

  it("accepts surrounding whitespace in date and time input", () => {
    expect(parseCairoSchedule(" 2028-07-15 ", " 10:30 ")).toEqual({
      epochMs: Date.UTC(2028, 6, 15, 7, 30),
      iso: "2028-07-15T10:30:00+03:00",
    });
  });
});

describe("extractCairoIsoDate and extractCairoIsoTime", () => {
  it("extracts Cairo date and time from offset ISO strings in winter", () => {
    expect(extractCairoIsoDate("2028-01-15T10:30:00+02:00")).toBe("2028-01-15");
    expect(extractCairoIsoTime("2028-01-15T10:30:00+02:00")).toBe("10:30");
  });

  it("extracts Cairo date and time from UTC instants in summer DST", () => {
    // 2028-07-09T21:30:00.000Z is 2028-07-10 00:30 in Africa/Cairo (+03:00).
    expect(extractCairoIsoDate("2028-07-09T21:30:00.000Z")).toBe("2028-07-10");
    expect(extractCairoIsoTime("2028-07-09T21:30:00.000Z")).toBe("00:30");
  });

  it("normalizes Cairo midnight to hour 00", () => {
    // 2028-01-14T22:00:00.000Z is 2028-01-15 00:00 in Africa/Cairo (+02:00).
    expect(extractCairoIsoDate("2028-01-14T22:00:00.000Z")).toBe("2028-01-15");
    expect(extractCairoIsoTime("2028-01-14T22:00:00.000Z")).toBe("00:00");
  });

  it("returns empty strings for invalid ISO timestamps", () => {
    expect(extractCairoIsoDate("not-a-date")).toBe("");
    expect(extractCairoIsoTime("not-a-date")).toBe("");
  });
});

describe("getCairoTodayDate and getDefaultCairoPickupDate", () => {
  it("rolls over at Cairo midnight in winter and advances the default pickup to the next day", () => {
    const beforeMidnight = Date.parse("2026-12-31T21:59:59.000Z");
    const atMidnight = Date.parse("2026-12-31T22:00:00.000Z");

    expect(getCairoTodayDate(beforeMidnight)).toBe("2026-12-31");
    expect(getDefaultCairoPickupDate(beforeMidnight)).toBe("2027-01-01");
    expect(getCairoTodayDate(atMidnight)).toBe("2027-01-01");
    expect(getDefaultCairoPickupDate(atMidnight)).toBe("2027-01-02");
  });

  it("rolls over at Cairo midnight in summer DST (+03:00)", () => {
    const beforeMidnight = Date.parse("2028-07-09T20:59:59.000Z");
    const atMidnight = Date.parse("2028-07-09T21:00:00.000Z");

    expect(getCairoTodayDate(beforeMidnight)).toBe("2028-07-09");
    expect(getDefaultCairoPickupDate(beforeMidnight)).toBe("2028-07-10");
    expect(getCairoTodayDate(atMidnight)).toBe("2028-07-10");
    expect(getDefaultCairoPickupDate(atMidnight)).toBe("2028-07-11");
  });

  it("resolves calendar days accurately across spring-forward and fall-back DST transitions", () => {
    // Spring forward: 2028-04-27 23:59:59 Cairo (+02:00) is 21:59:59Z.
    // 22:00Z is 2028-04-28 01:00:00 Cairo after the clock jump.
    expect(getCairoTodayDate(Date.parse("2028-04-27T21:59:59.000Z"))).toBe(
      "2028-04-27",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-04-27T21:59:59.000Z")),
    ).toBe("2028-04-28");
    expect(getCairoTodayDate(Date.parse("2028-04-27T22:00:00.000Z"))).toBe(
      "2028-04-28",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-04-27T22:00:00.000Z")),
    ).toBe("2028-04-29");

    // Fall back: 2028-10-26 22:59:59 Cairo (+03:00) is 19:59:59Z; 21:00Z is
    // 23:00 Cairo after the repeated hour, and 22:00Z is the next Cairo day.
    expect(getCairoTodayDate(Date.parse("2028-10-26T19:59:59.000Z"))).toBe(
      "2028-10-26",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-10-26T19:59:59.000Z")),
    ).toBe("2028-10-27");
    expect(getCairoTodayDate(Date.parse("2028-10-26T21:00:00.000Z"))).toBe(
      "2028-10-26",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-10-26T21:00:00.000Z")),
    ).toBe("2028-10-27");
    expect(getCairoTodayDate(Date.parse("2028-10-26T22:00:00.000Z"))).toBe(
      "2028-10-27",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-10-26T22:00:00.000Z")),
    ).toBe("2028-10-28");
  });

  it("rolls over month, leap-day, and year boundaries", () => {
    expect(getCairoTodayDate(Date.parse("2028-02-28T21:30:00.000Z"))).toBe(
      "2028-02-28",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-02-28T21:30:00.000Z")),
    ).toBe("2028-02-29");
    expect(getCairoTodayDate(Date.parse("2028-02-28T22:00:00.000Z"))).toBe(
      "2028-02-29",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-02-28T22:00:00.000Z")),
    ).toBe("2028-03-01");
    expect(getCairoTodayDate(Date.parse("2028-12-31T22:00:00.000Z"))).toBe(
      "2029-01-01",
    );
    expect(
      getDefaultCairoPickupDate(Date.parse("2028-12-31T22:00:00.000Z")),
    ).toBe("2029-01-02");
  });

  it("returns empty strings for non-finite timestamps", () => {
    expect(getCairoTodayDate(Number.NaN)).toBe("");
    expect(getDefaultCairoPickupDate(Number.POSITIVE_INFINITY)).toBe("");
  });
});

describe("SCHEDULED_AT_PAST_SKEW_MS", () => {
  it("is a five-minute allowance", () => {
    expect(SCHEDULED_AT_PAST_SKEW_MS).toBe(5 * 60 * 1000);
  });

  it("accepts a pickup exactly at the five-minute boundary and rejects one minute earlier", () => {
    // 2028-07-10T09:00:00Z is 12:00 in Africa/Cairo (+03:00).
    const nowMs = Date.parse("2028-07-10T09:00:00.000Z");
    expect(
      validateTrip({ ...baseTrip, time: "11:56" }, nowMs, defaultFleet),
    ).toEqual({});
    expect(
      validateTrip({ ...baseTrip, time: "11:55" }, nowMs, defaultFleet),
    ).toEqual({});
    expect(
      validateTrip({ ...baseTrip, time: "11:54" }, nowMs, defaultFleet),
    ).toEqual({
      time: "scheduleInPast",
    });
  });

  it("applies the boundary in Cairo wall time during winter", () => {
    // 2028-01-15T08:35:00Z is 10:35 in Africa/Cairo (+02:00).
    const nowMs = Date.parse("2028-01-15T08:35:00.000Z");
    expect(
      validateTrip(
        { ...baseTrip, date: "2028-01-15", time: "10:30" },
        nowMs,
        defaultFleet,
      ),
    ).toEqual({});
    expect(
      validateTrip(
        { ...baseTrip, date: "2028-01-15", time: "10:29" },
        nowMs,
        defaultFleet,
      ),
    ).toEqual({
      time: "scheduleInPast",
    });
  });
});

describe("validateTrip schedule rules", () => {
  const nowMs = Date.parse("2028-01-01T00:00:00.000Z");

  it("rejects non-existent spring-forward gap wall times as invalidSchedule", () => {
    expect(
      validateTrip(
        { ...baseTrip, date: "2028-04-28", time: "00:30" },
        nowMs,
        defaultFleet,
      ),
    ).toEqual({ date: "invalidSchedule" });
  });

  it("rejects malformed dates and times as invalidSchedule", () => {
    expect(
      validateTrip({ ...baseTrip, date: "2028-02-30" }, nowMs, defaultFleet),
    ).toEqual({
      date: "invalidSchedule",
    });
    expect(
      validateTrip({ ...baseTrip, time: "24:00" }, nowMs, defaultFleet),
    ).toEqual({
      time: "invalidSchedule",
    });
  });

  it("requires scheduled date and time", () => {
    expect(
      validateTrip({ ...baseTrip, date: "", time: "" }, nowMs, defaultFleet),
    ).toEqual({
      date: "required",
      time: "required",
    });
  });

  it("ignores schedule fields for on-demand trips", () => {
    expect(
      validateTrip(
        { ...baseTrip, timing: "onDemand", date: "not-a-date", time: "25:99" },
        nowMs,
        defaultFleet,
      ),
    ).toEqual({});
  });

  it("lists active fields per service and timing", () => {
    expect(activeFields(baseTrip)).toEqual([
      "pickup",
      "destination",
      "date",
      "time",
      "passengers",
      "luggage",
    ]);
    expect(activeFields({ ...baseTrip, service: "hourly" })).toEqual([
      "pickup",
      "hours",
      "date",
      "time",
      "passengers",
      "luggage",
    ]);
    expect(activeFields({ ...baseTrip, timing: "onDemand" })).toEqual([
      "pickup",
      "destination",
      "passengers",
      "luggage",
    ]);
  });
});

describe("validateTrip fleet capacity and identical location rules", () => {
  const nowMs = Date.parse("2028-01-01T00:00:00.000Z");
  const fleet: FleetCapacity = defaultFleet;

  it("accepts trips within the active fleet envelope", () => {
    expect(
      validateTrip(
        { ...baseTrip, passengers: "6", luggage: "5" },
        nowMs,
        fleet,
      ),
    ).toEqual({});
  });

  it("rejects passenger and luggage counts above the fleet maximum with specific issue keys", () => {
    expect(
      validateTrip({ ...baseTrip, passengers: "999" }, nowMs, fleet),
    ).toEqual({ passengers: "maxPassengersExceeded" });
    expect(validateTrip({ ...baseTrip, luggage: "999" }, nowMs, fleet)).toEqual(
      { luggage: "maxLuggageExceeded" },
    );
    expect(
      validateTrip(
        { ...baseTrip, passengers: "999", luggage: "999" },
        nowMs,
        fleet,
      ),
    ).toEqual({
      passengers: "maxPassengersExceeded",
      luggage: "maxLuggageExceeded",
    });
  });

  it("fails closed with fleetUnavailable when capacity is undefined or null while keeping format and sameLocation checks", () => {
    expect(evaluateTripCapacity(2, 0, undefined)).toEqual({
      passengers: "fleetUnavailable",
    });
    expect(evaluateTripCapacity(2, 0, null)).toEqual({
      passengers: "fleetUnavailable",
    });
    expect(
      validateTrip({ ...baseTrip, passengers: "999" }, nowMs, undefined),
    ).toEqual({ passengers: "fleetUnavailable" });
    expect(
      validateTrip(
        { ...baseTrip, passengers: "999", luggage: "999" },
        nowMs,
        null,
      ),
    ).toEqual({ passengers: "fleetUnavailable" });
    expect(
      validateTrip(
        {
          ...baseTrip,
          passengers: "0",
          destination: "  airport  ",
        },
        nowMs,
        null,
      ),
    ).toEqual({ passengers: "passengerCount", destination: "sameLocation" });
  });

  it("reports fleetUnavailable when the backend returns an empty active catalog", () => {
    expect(
      validateTrip({ ...baseTrip, passengers: "2" }, nowMs, {
        maxPassengers: 0,
        maxLuggage: 0,
        classes: [],
      }),
    ).toEqual({ passengers: "fleetUnavailable" });
  });

  it("does not duplicate capacity errors over invalid numeric input", () => {
    expect(
      validateTrip({ ...baseTrip, passengers: "abc" }, nowMs, fleet),
    ).toEqual({ passengers: "passengerCount" });
    expect(
      validateTrip({ ...baseTrip, passengers: "0" }, nowMs, fleet),
    ).toEqual({ passengers: "passengerCount" });
  });

  it("reports capacityCombination when each count fits the fleet max but no single class fits both", () => {
    const splitFleet: FleetCapacity = {
      maxPassengers: 4,
      maxLuggage: 4,
      classes: [
        { slug: "people-mover", maxPassengers: 4, maxLuggage: 2 },
        { slug: "luggage-van", maxPassengers: 2, maxLuggage: 4 },
      ],
    };
    expect(evaluateTripCapacity(3, 3, splitFleet)).toEqual({
      passengers: "capacityCombination",
    });
    expect(
      validateTrip(
        { ...baseTrip, passengers: "3", luggage: "3" },
        nowMs,
        splitFleet,
      ),
    ).toEqual({ passengers: "capacityCombination" });
    expect(evaluateTripCapacity(4, 2, splitFleet)).toEqual({});
  });

  it("normalizes locations with NFKC, trim, collapsed whitespace, and lowercase", () => {
    expect(normalizeComparableLocation("  Cairo   Airport ")).toBe(
      "cairo airport",
    );
    expect(normalizeComparableLocation("Ｃａｉｒｏ　Ａｉｒｐｏｒｔ")).toBe(
      "cairo airport",
    );
    expect(areLocationsIdentical("Cairo Airport", "  cairo   airport ")).toBe(
      true,
    );
    expect(areLocationsIdentical("Cairo Airport", "Cairo")).toBe(false);
  });

  it("rejects identical point-to-point pickup and destination and ignores hourly trips", () => {
    expect(
      validateTrip(
        {
          ...baseTrip,
          pickup: "Cairo Airport",
          destination: "  cairo   airport ",
        },
        nowMs,
        fleet,
      ),
    ).toEqual({ destination: "sameLocation" });
    expect(
      validateTrip(
        {
          ...baseTrip,
          service: "hourly",
          pickup: "Cairo Airport",
          destination: "  cairo   airport ",
          hours: "2",
        },
        nowMs,
        fleet,
      ),
    ).toEqual({});
  });
});
