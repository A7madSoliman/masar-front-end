import { describe, expect, it } from "vitest";
import {
  ORGANIZATION,
  ROLE_MEMBER_ID,
  STATEMENT_MONTH,
  TRIPS,
} from "./fixtures";
import {
  DEFAULT_EXPENSE_STATEMENT_FILTERS,
  DEFAULT_TRIP_FILTERS,
  filterExpenseStatements,
  filterTrips,
  findAuthorizedTrip,
  findExpenseStatementById,
  getExpenseStatementIds,
  getExpenseStatements,
  hasActiveExpenseStatementFilters,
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
    expect(ORGANIZATION.taxId).toBe("123-456-789");
    for (const trip of TRIPS) {
      expect(trip.organizationId).toBe(ORGANIZATION.id);
      expect(trip.paymentStatus).toBe("paid");
      expect(isTripReference(trip.reference)).toBe(true);
      expect(Number.isInteger(trip.fareCents)).toBe(true);
      expect(trip.fareCents).toBeGreaterThanOrEqual(12000);
      expect(trip.fareCents).toBeLessThanOrEqual(28500);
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
      monthlyPaidSpendCents: 205000,
    });
    expect(employee).toEqual({
      totalTrips: 3,
      activeTrips: 1,
      completedTrips: 2,
      monthlyPaidSpendCents: 57000,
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
      expect(summary.monthlyPaidSpendCents).toBe(
        trips.reduce((sum, trip) => sum + trip.fareCents, 0),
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
        trip.bookedForSomeoneElse && trip.bookedAt.startsWith(STATEMENT_MONTH),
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
      if (trip.vehicleModel !== null) {
        expect(trip.vehicleModel.length).toBeGreaterThan(0);
      }
    }

    expect(TRIPS.some((trip) => trip.vehicleModel !== null)).toBe(true);
    expect(TRIPS.some((trip) => trip.vehicleModel === null)).toBe(true);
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

describe("corporate expense statements", () => {
  it("derives two reconciled monthly statements from TRIPS without changing trips", () => {
    const statements = getExpenseStatements();

    expect(statements.map((statement) => statement.id)).toEqual([
      "STM-2026-12",
      "STM-2026-11",
    ]);
    expect(getExpenseStatementIds()).toEqual(["STM-2026-12", "STM-2026-11"]);
    expect(statements.map((statement) => statement.month)).toEqual([
      "2026-12",
      "2026-11",
    ]);
    expect(TRIPS).toHaveLength(11);

    const [december, november] = statements;
    expect(december).toMatchObject({
      id: "STM-2026-12",
      month: "2026-12",
      organizationId: ORGANIZATION.id,
      periodStart: "2026-12-01T00:00:00Z",
      periodEnd: "2026-12-31T23:59:59Z",
      issuedAt: "2026-12-01T00:00:00Z",
      cycle: "current",
      paymentStatus: "paid",
      tripCount: 10,
      completedCount: 5,
      cancelledCount: 1,
      totalPaidCents: 205000,
      cancelledFareCents: 12000,
    });
    expect(november).toMatchObject({
      id: "STM-2026-11",
      month: "2026-11",
      organizationId: ORGANIZATION.id,
      periodStart: "2026-11-01T00:00:00Z",
      periodEnd: "2026-11-30T23:59:59Z",
      issuedAt: "2026-12-01T00:00:00Z",
      cycle: "closed",
      paymentStatus: "paid",
      tripCount: 1,
      completedCount: 1,
      cancelledCount: 0,
      totalPaidCents: 14000,
      cancelledFareCents: 0,
    });
    expect(december!.trips.map((trip) => trip.reference)).toEqual(
      statementTrips().map((trip) => trip.reference),
    );
    expect(november!.trips.map((trip) => trip.reference)).toEqual([
      "MSR-20261125-0011",
    ]);
    expect(december!.trips.some((trip) => trip.id === "trip_0003")).toBe(true);
  });

  it("reconciles 1:1 with workspaceSummary and filterTrips for each month", () => {
    const statements = getExpenseStatements();
    const december = statements.find(
      (statement) => statement.id === "STM-2026-12",
    )!;
    const november = statements.find(
      (statement) => statement.id === "STM-2026-11",
    )!;

    const adminSummary = workspaceSummary("admin");
    expect(adminSummary.monthlyPaidSpendCents).toBe(december.totalPaidCents);
    expect(adminSummary.totalTrips).toBe(december.tripCount);

    for (const [month, statement] of [
      ["2026-12", december],
      ["2026-11", november],
    ] as const) {
      const trips = filterTrips("admin", {
        ...DEFAULT_TRIP_FILTERS,
        month,
      });
      expect(trips).toHaveLength(statement.tripCount);
      expect(trips.reduce((sum, trip) => sum + trip.fareCents, 0)).toBe(
        statement.totalPaidCents,
      );
      expect(trips.filter((trip) => trip.status === "completed")).toHaveLength(
        statement.completedCount,
      );
      expect(trips.filter((trip) => trip.status === "cancelled")).toHaveLength(
        statement.cancelledCount,
      );
    }

    const allTrips = filterTrips("admin", {
      ...DEFAULT_TRIP_FILTERS,
      month: "all",
    });
    expect(allTrips).toHaveLength(
      statements.reduce((sum, statement) => sum + statement.tripCount, 0),
    );
    expect(allTrips.reduce((sum, trip) => sum + trip.fareCents, 0)).toBe(
      statements.reduce((sum, statement) => sum + statement.totalPaidCents, 0),
    );
  });

  it("finds statements by ID and ignores unknown identifiers", () => {
    expect(findExpenseStatementById("STM-2026-12")?.totalPaidCents).toBe(
      205000,
    );
    expect(findExpenseStatementById("STM-2026-11")?.cycle).toBe("closed");
    expect(findExpenseStatementById("STM-9999-99")).toBeUndefined();
  });

  it("filters statements in memory by period and localized period labels", () => {
    const statements = getExpenseStatements();

    expect(
      filterExpenseStatements(DEFAULT_EXPENSE_STATEMENT_FILTERS, statements),
    ).toHaveLength(2);
    expect(
      filterExpenseStatements(
        { ...DEFAULT_EXPENSE_STATEMENT_FILTERS, period: "2026-11" },
        statements,
      ).map((statement) => statement.id),
    ).toEqual(["STM-2026-11"]);
    expect(
      filterExpenseStatements(
        { ...DEFAULT_EXPENSE_STATEMENT_FILTERS, query: "stm-2026-12" },
        statements,
      ).map((statement) => statement.id),
    ).toEqual(["STM-2026-12"]);
    expect(
      filterExpenseStatements(
        { ...DEFAULT_EXPENSE_STATEMENT_FILTERS, query: "novembre" },
        statements,
        "fr",
      ).map((statement) => statement.id),
    ).toEqual(["STM-2026-11"]);
    expect(
      filterExpenseStatements(
        { ...DEFAULT_EXPENSE_STATEMENT_FILTERS, query: "ديسمبر" },
        statements,
        "ar",
      ).map((statement) => statement.id),
    ).toEqual(["STM-2026-12"]);
    expect(
      filterExpenseStatements(
        {
          period: "2026-12",
          query: "novembre",
        },
        statements,
        "fr",
      ),
    ).toEqual([]);
    expect(
      filterExpenseStatements(
        { ...DEFAULT_EXPENSE_STATEMENT_FILTERS, query: "no-such" },
        statements,
      ),
    ).toEqual([]);

    expect(
      hasActiveExpenseStatementFilters(DEFAULT_EXPENSE_STATEMENT_FILTERS),
    ).toBe(false);
    expect(
      hasActiveExpenseStatementFilters({
        ...DEFAULT_EXPENSE_STATEMENT_FILTERS,
        query: "   ",
      }),
    ).toBe(false);
    expect(
      hasActiveExpenseStatementFilters({
        ...DEFAULT_EXPENSE_STATEMENT_FILTERS,
        period: "2026-11",
      }),
    ).toBe(true);
    expect(
      hasActiveExpenseStatementFilters({
        ...DEFAULT_EXPENSE_STATEMENT_FILTERS,
        query: "stm",
      }),
    ).toBe(true);
  });
});
