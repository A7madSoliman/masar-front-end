import { describe, expect, it } from "vitest";
import {
  buildSearchHandoff,
  consumeBookingHandoff,
  parseValidHours,
  stageBookingHandoff,
} from "./handoff";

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
