import { describe, expect, it } from "vitest";
import {
  DEFAULT_PERSONAL_BOOKING_FILTERS,
  hasActivePersonalBookingFilters,
  PERSONAL_BOOKING_SORTS,
  PERSONAL_BOOKING_STATUS_FILTERS,
} from "./selectors";
import { isIndividualReceiptReference, isPersonalTripReference } from "./types";

describe("personal booking filters & reference validators", () => {
  it("exposes supported status filters and server sort options", () => {
    expect(PERSONAL_BOOKING_STATUS_FILTERS).toEqual([
      "all",
      "booked",
      "inProgress",
      "completed",
      "cancelled",
    ]);
    expect(PERSONAL_BOOKING_SORTS).toEqual([
      "bookedAt_desc",
      "bookedAt_asc",
      "scheduledAt_desc",
      "scheduledAt_asc",
    ]);
  });

  it("detects active status, search, and sort filters cleanly", () => {
    expect(
      hasActivePersonalBookingFilters(DEFAULT_PERSONAL_BOOKING_FILTERS),
    ).toBe(false);
    expect(
      hasActivePersonalBookingFilters({
        status: "all",
        query: "   ",
        sort: "bookedAt_desc",
      }),
    ).toBe(false);
    expect(
      hasActivePersonalBookingFilters({
        status: "booked",
        query: "",
        sort: "bookedAt_desc",
      }),
    ).toBe(true);
    expect(
      hasActivePersonalBookingFilters({
        status: "all",
        query: "  airport ",
        sort: "bookedAt_desc",
      }),
    ).toBe(true);
    expect(
      hasActivePersonalBookingFilters({
        status: "all",
        query: "",
        sort: "scheduledAt_asc",
      }),
    ).toBe(true);
  });

  it("validates MSR trip references and RCP individual receipt references", () => {
    expect(isPersonalTripReference("MSR-20261228-1001")).toBe(true);
    expect(isPersonalTripReference("MSR-2026-1001")).toBe(false);
    expect(isPersonalTripReference("STM-202612-1001")).toBe(false);

    expect(isIndividualReceiptReference("RCP-202612-1001")).toBe(true);
    expect(isIndividualReceiptReference("RCP-202612-001")).toBe(false);
    expect(isIndividualReceiptReference("MSR-202612-1001")).toBe(false);
  });
});
