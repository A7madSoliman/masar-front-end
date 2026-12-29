import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXPENSE_STATEMENT_FILTERS,
  DEFAULT_TRIP_FILTERS,
  hasActiveExpenseStatementFilters,
  hasActiveTripFilters,
  isActiveStatus,
} from "./selectors";
import { isTripReference } from "./types";

describe("dashboard filter selectors", () => {
  it("defaults trips month filter to 'all' matching BE-006 and detects active filters", () => {
    expect(DEFAULT_TRIP_FILTERS).toEqual({
      month: "all",
      status: "all",
      query: "",
    });
    expect(hasActiveTripFilters(DEFAULT_TRIP_FILTERS)).toBe(false);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, query: "   " }),
    ).toBe(false);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, month: "2026-12" }),
    ).toBe(true);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, status: "completed" }),
    ).toBe(true);
    expect(
      hasActiveTripFilters({ ...DEFAULT_TRIP_FILTERS, query: "nadia" }),
    ).toBe(true);
  });

  it("detects active expense statement filters without treating whitespace as search", () => {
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
        query: "STM-2026",
      }),
    ).toBe(true);
  });

  it("classifies active trip statuses and validates MSR trip references", () => {
    expect(isActiveStatus("booked")).toBe(true);
    expect(isActiveStatus("inProgress")).toBe(true);
    expect(isActiveStatus("completed")).toBe(false);
    expect(isActiveStatus("cancelled")).toBe(false);

    expect(isTripReference("MSR-20261218-0007")).toBe(true);
    expect(isTripReference("INV-2026-01")).toBe(false);
  });
});
