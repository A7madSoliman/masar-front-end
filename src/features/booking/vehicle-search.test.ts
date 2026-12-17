import { describe, expect, it } from "vitest";
import {
  evaluateSimulatedVehicleSearch,
  type VehicleSearchQuery,
} from "./vehicle-search";

const baseQuery: VehicleSearchQuery = {
  service: "pointToPoint",
  timing: "scheduled",
  pickup: "Cairo Airport",
  destination: "Zamalek",
  hours: null,
  date: "2026-12-20",
  time: "09:00",
  passengers: 2,
  luggage: 2,
};

describe("evaluateSimulatedVehicleSearch", () => {
  it("returns deterministic custom fares and specific models for scheduled trips", () => {
    const first = evaluateSimulatedVehicleSearch(baseQuery);
    const second = evaluateSimulatedVehicleSearch(baseQuery);
    expect(first).toEqual(second);
    expect(first.status).toBe("ready");
    if (first.status !== "ready") return;
    expect(first.pricingKind).toBe("customQuote");
    expect(first.classes).toHaveLength(3);
    expect(first.classes[0]?.models.length).toBeGreaterThan(0);
  });

  it("omits specific models for on-demand trips", () => {
    const result = evaluateSimulatedVehicleSearch({
      ...baseQuery,
      timing: "onDemand",
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.classes.every((c) => c.models.length === 0)).toBe(true);
  });

  it("returns fixed package fares when packageId is present", () => {
    const result = evaluateSimulatedVehicleSearch({
      ...baseQuery,
      packageId: "pyramids",
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.pricingKind).toBe("fixedPackage");
    expect(result.classes[0]?.amount).toBe(120);
  });

  it("calculates hourly fares proportional to duration", () => {
    const twoHours = evaluateSimulatedVehicleSearch({
      ...baseQuery,
      service: "hourly",
      hours: 2,
    });
    const fourHours = evaluateSimulatedVehicleSearch({
      ...baseQuery,
      service: "hourly",
      hours: 4,
    });
    expect(twoHours.status).toBe("ready");
    expect(fourHours.status).toBe("ready");
    if (twoHours.status !== "ready" || fourHours.status !== "ready") return;
    expect(fourHours.classes[0]!.amount).toBeGreaterThan(
      twoHours.classes[0]!.amount,
    );
  });

  it("enforces capacity eligibility and returns empty when no class fits", () => {
    const partial = evaluateSimulatedVehicleSearch({
      ...baseQuery,
      passengers: 5,
      luggage: 4,
    });
    expect(partial.status).toBe("ready");
    if (partial.status !== "ready") return;
    expect(partial.classes[0]?.eligibleForCapacity).toBe(false);
    expect(partial.classes[2]?.eligibleForCapacity).toBe(true);

    const none = evaluateSimulatedVehicleSearch({
      ...baseQuery,
      passengers: 9,
    });
    expect(none).toEqual({ status: "empty", reason: "capacity" });
  });

  it("supports deterministic no-availability and error outcomes", () => {
    expect(
      evaluateSimulatedVehicleSearch({
        ...baseQuery,
        pickup: "NO_AVAILABILITY zone",
      }),
    ).toEqual({ status: "empty", reason: "availability" });

    expect(
      evaluateSimulatedVehicleSearch({
        ...baseQuery,
        destination: "SIMULATE_ERROR test",
      }),
    ).toEqual({ status: "error", code: "SERVICE_UNAVAILABLE" });
  });
});
