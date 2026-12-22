import { describe, expect, it } from "vitest";
import {
  ORGANIZATION,
  ROLE_MEMBER_ID,
  STATEMENT_MONTH,
  TRIPS,
} from "./fixtures";
import {
  scopedTrips,
  statementTrips,
  summarizeTrips,
  workspaceSummary,
} from "./selectors";
import { TRIP_REFERENCE_PATTERN } from "./types";

describe("corporate workspace model", () => {
  it("keeps every fixture tenant-scoped, paid and reference-valid", () => {
    expect(TRIPS.length).toBeGreaterThan(0);
    for (const trip of TRIPS) {
      expect(trip.organizationId).toBe(ORGANIZATION.id);
      expect(trip.paymentStatus).toBe("paid");
      expect(trip.reference).toMatch(TRIP_REFERENCE_PATTERN);
      expect(Number.isInteger(trip.fareUsd)).toBe(true);
      expect(trip.fareUsd).toBeGreaterThanOrEqual(120);
      expect(trip.fareUsd).toBeLessThanOrEqual(285);
    }
  });

  it("limits the statement to the fixture month and sorts newest first", () => {
    const december = statementTrips();
    expect(december).toHaveLength(10);
    expect(
      december.every((trip) => trip.bookedAt.startsWith(STATEMENT_MONTH)),
    ).toBe(true);
    expect(december.map((trip) => trip.bookedAt)).toEqual(
      [...december.map((trip) => trip.bookedAt)].sort().reverse(),
    );
  });

  it("scopes admin to the organization and employee to their own requests", () => {
    const adminTrips = scopedTrips("admin");
    const employeeTrips = scopedTrips("employee");

    expect(adminTrips).toHaveLength(10);
    expect(employeeTrips).toHaveLength(3);
    expect(
      employeeTrips.every(
        (trip) => trip.requesterId === ROLE_MEMBER_ID.employee,
      ),
    ).toBe(true);
    for (const trip of employeeTrips) {
      expect(adminTrips.some((item) => item.id === trip.id)).toBe(true);
    }
  });

  it("derives mathematically consistent summaries per role", () => {
    const admin = workspaceSummary("admin");
    const employee = workspaceSummary("employee");

    expect(admin).toEqual({
      totalTrips: 10,
      activeTrips: 4,
      completedTrips: 5,
      monthlyPaidSpendUsd: 2050,
    });
    expect(employee).toEqual({
      totalTrips: 3,
      activeTrips: 1,
      completedTrips: 2,
      monthlyPaidSpendUsd: 570,
    });

    for (const trips of [scopedTrips("admin"), scopedTrips("employee")]) {
      const summary = summarizeTrips(trips);
      const statuses = trips.map((trip) => trip.status);
      expect(summary.activeTrips).toBe(
        statuses.filter(
          (status) => status === "booked" || status === "inProgress",
        ).length,
      );
      expect(summary.completedTrips).toBe(
        statuses.filter((status) => status === "completed").length,
      );
      expect(summary.monthlyPaidSpendUsd).toBe(
        trips.reduce((sum, trip) => sum + trip.fareUsd, 0),
      );
      expect(summary.totalTrips).toBe(
        summary.activeTrips +
          summary.completedTrips +
          statuses.filter((status) => status === "cancelled").length,
      );
    }
  });

  it("keeps requester and passenger distinct for executive bookings", () => {
    const bookedForOthers = TRIPS.filter(
      (trip) =>
        trip.requesterId !== trip.passengerId &&
        trip.bookedAt.startsWith(STATEMENT_MONTH),
    );
    expect(bookedForOthers.length).toBeGreaterThan(0);
    expect(
      bookedForOthers.some(
        (trip) =>
          trip.requesterId === ROLE_MEMBER_ID.employee &&
          trip.passengerName !== trip.requesterName,
      ),
    ).toBe(true);
  });
});
