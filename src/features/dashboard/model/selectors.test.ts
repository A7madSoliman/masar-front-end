import { describe, expect, it } from "vitest";
import {
  ORGANIZATION,
  ROLE_MEMBER_ID,
  STATEMENT_MONTH,
  TRIPS,
} from "./fixtures";
import {
  DEFAULT_TRIP_FILTERS,
  filterTrips,
  findAuthorizedTrip,
  hasActiveTripFilters,
  roleScopedTrips,
  scopedTrips,
  statementTrips,
  summarizeTrips,
  workspaceSummary,
} from "./selectors";
import { isTripReference } from "./types";

describe("corporate workspace model", () => {
  it("keeps every fixture tenant-scoped, paid and reference-valid", () => {
    expect(TRIPS.length).toBeGreaterThan(0);
    for (const trip of TRIPS) {
      expect(trip.organizationId).toBe(ORGANIZATION.id);
      expect(trip.paymentStatus).toBe("paid");
      expect(isTripReference(trip.reference)).toBe(true);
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

  it("enriches fixtures with unique receipts, schedules and vehicle details", () => {
    const receipts = new Set(TRIPS.map((trip) => trip.receiptReference));
    expect(receipts.size).toBe(TRIPS.length);

    for (const trip of TRIPS) {
      expect(trip.receiptReference).toMatch(/^RCP-\d{6}-\d{4}$/);
      expect(Number.isNaN(Date.parse(trip.scheduledAt))).toBe(false);
      expect(["pointToPoint", "hourly"]).toContain(trip.service);
      expect(["executive-sedan", "luxury-sedan", "executive-suv"]).toContain(
        trip.vehicleClassId,
      );
      if (trip.vehicleModel !== undefined) {
        expect(trip.vehicleModel.length).toBeGreaterThan(0);
      }
    }

    expect(TRIPS.some((trip) => trip.vehicleModel !== undefined)).toBe(true);
    expect(TRIPS.some((trip) => trip.vehicleModel === undefined)).toBe(true);
    expect(TRIPS.some((trip) => trip.service === "hourly")).toBe(true);
    expect(TRIPS.some((trip) => trip.service === "pointToPoint")).toBe(true);
  });
});

describe("corporate trip filtering", () => {
  it("scopes by role before applying booking month", () => {
    expect(roleScopedTrips("admin")).toHaveLength(11);
    expect(roleScopedTrips("employee")).toHaveLength(4);

    expect(filterTrips("admin")).toHaveLength(10);
    expect(filterTrips("employee")).toHaveLength(3);

    expect(
      filterTrips("admin", { ...DEFAULT_TRIP_FILTERS, month: "2026-11" }),
    ).toHaveLength(1);
    expect(
      filterTrips("employee", { ...DEFAULT_TRIP_FILTERS, month: "2026-11" }),
    ).toHaveLength(1);
    expect(
      filterTrips("admin", { ...DEFAULT_TRIP_FILTERS, month: "all" }),
    ).toHaveLength(11);
    expect(
      filterTrips("employee", { ...DEFAULT_TRIP_FILTERS, month: "all" }),
    ).toHaveLength(4);
  });

  it("filters by lifecycle status within the role scope", () => {
    const statusCases = [
      ["booked", 2, 1],
      ["inProgress", 2, 0],
      ["completed", 5, 2],
      ["cancelled", 1, 0],
    ] as const;

    for (const [status, adminCount, employeeCount] of statusCases) {
      expect(
        filterTrips("admin", { ...DEFAULT_TRIP_FILTERS, status }),
      ).toHaveLength(adminCount);
      expect(
        filterTrips("employee", { ...DEFAULT_TRIP_FILTERS, status }),
      ).toHaveLength(employeeCount);
    }
  });

  it("searches reference, passenger, requester, pickup and dropoff in memory", () => {
    const search = (
      query: string,
      role: "admin" | "employee" = "admin",
      overrides: Partial<typeof DEFAULT_TRIP_FILTERS> = {},
    ) =>
      filterTrips(role, {
        ...DEFAULT_TRIP_FILTERS,
        ...overrides,
        query,
      }).map((trip) => trip.reference);

    expect(search("msr-20261218")).toEqual(["MSR-20261218-0007"]);
    expect(search("  NADIA  ")).toEqual([
      "MSR-20261211-0005",
      "MSR-20261205-0002",
    ]);
    expect(search("karim")).toEqual(["MSR-20261222-0010", "MSR-20261214-0006"]);
    expect(search("north coast")).toEqual(["MSR-20261222-0010"]);
    expect(search("smart village")).toEqual(["MSR-20261208-0003"]);
    expect(search("jean-marc", "employee")).toEqual(["MSR-20261218-0007"]);
    expect(search("does-not-exist")).toEqual([]);
  });

  it("never leaks another member's trip to the employee through search or detail lookup", () => {
    expect(
      filterTrips("employee", {
        ...DEFAULT_TRIP_FILTERS,
        month: "all",
        query: "layla",
      }),
    ).toEqual([]);
    expect(
      filterTrips("employee", {
        ...DEFAULT_TRIP_FILTERS,
        query: "MSR-20261209",
      }),
    ).toEqual([]);
    expect(findAuthorizedTrip("employee", "trip_0004")).toBeUndefined();
    expect(findAuthorizedTrip("employee", "trip_0002")?.id).toBe("trip_0002");
    expect(findAuthorizedTrip("admin", "trip_0004")?.id).toBe("trip_0004");
  });

  it("combines month, status and search filters", () => {
    const combined = filterTrips("admin", {
      ...DEFAULT_TRIP_FILTERS,
      month: "all",
      status: "completed",
      query: "omar",
    }).map((trip) => trip.reference);

    expect(combined).toEqual([
      "MSR-20261205-0002",
      "MSR-20261202-0001",
      "MSR-20261125-0011",
    ]);
  });

  it("detects active filters without treating whitespace as a search", () => {
    expect(hasActiveTripFilters(DEFAULT_TRIP_FILTERS)).toBe(false);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, query: "   " }),
    ).toBe(false);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, month: "2026-11" }),
    ).toBe(true);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, month: "all" }),
    ).toBe(true);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, status: "completed" }),
    ).toBe(true);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, query: "nadia" }),
    ).toBe(true);
  });
});
