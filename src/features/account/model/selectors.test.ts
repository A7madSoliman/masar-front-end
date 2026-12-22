import { describe, expect, it } from "vitest";
import { PERSONAL_ACCOUNT, PERSONAL_BOOKINGS } from "./fixtures";
import {
  DEFAULT_PERSONAL_BOOKING_FILTERS,
  filterPersonalBookings,
  getNextUpcomingBooking,
  getPersonalBookingSummary,
  hasActivePersonalBookingFilters,
  PERSONAL_BOOKING_STATUS_FILTERS,
  sortPersonalBookingsNewestFirst,
} from "./selectors";
import {
  INDIVIDUAL_RECEIPT_REFERENCE_PATTERN,
  PERSONAL_BOOKING_STATUSES,
  PERSONAL_TRIP_REFERENCE_PATTERN,
  isIndividualReceiptReference,
  isPersonalTripReference,
} from "./types";

describe("personal account fixtures", () => {
  it("uses the distinct Tarek El-Masry personal persona", () => {
    expect(PERSONAL_ACCOUNT).toEqual({
      id: "acct_tarek_elmasry",
      name: "Tarek El-Masry",
      email: "tarek.elmasry@example.com",
    });
    expect(PERSONAL_ACCOUNT.name).not.toBe("Nadia Rashed");
    expect(JSON.stringify(PERSONAL_BOOKINGS)).not.toMatch(
      /Nukhba|organizationId|Corporate admin/i,
    );
  });

  it("keeps references, receipts, statuses and payment independent", () => {
    expect(PERSONAL_BOOKINGS).toHaveLength(6);

    const ids = new Set(PERSONAL_BOOKINGS.map((booking) => booking.id));
    const references = new Set(
      PERSONAL_BOOKINGS.map((booking) => booking.reference),
    );
    const receipts = new Set(
      PERSONAL_BOOKINGS.map((booking) => booking.receiptReference),
    );
    expect(ids.size).toBe(PERSONAL_BOOKINGS.length);
    expect(references.size).toBe(PERSONAL_BOOKINGS.length);
    expect(receipts.size).toBe(PERSONAL_BOOKINGS.length);

    for (const booking of PERSONAL_BOOKINGS) {
      expect(booking.reference).toMatch(PERSONAL_TRIP_REFERENCE_PATTERN);
      expect(booking.receiptReference).toMatch(
        INDIVIDUAL_RECEIPT_REFERENCE_PATTERN,
      );
      expect(isPersonalTripReference(booking.reference)).toBe(true);
      expect(isIndividualReceiptReference(booking.receiptReference)).toBe(true);
      expect(booking.paymentStatus).toBe("paid");
      expect(Number.isInteger(booking.paidUsd)).toBe(true);
      expect(booking.paidUsd).toBeGreaterThan(0);
      expect(Number.isNaN(Date.parse(booking.scheduledAt))).toBe(false);
      expect(Number.isNaN(Date.parse(booking.bookedAt))).toBe(false);
      expect(booking.receiptReference).not.toMatch(/STM-/);
    }

    expect(
      PERSONAL_BOOKING_STATUSES.every((status) =>
        PERSONAL_BOOKINGS.some((booking) => booking.status === status),
      ),
    ).toBe(true);
  });

  it("includes a scheduled booked model, an on-demand class and a guest passenger", () => {
    const scheduledModel = PERSONAL_BOOKINGS.find(
      (booking) =>
        booking.status === "booked" &&
        booking.timing === "scheduled" &&
        Boolean(booking.vehicleModel),
    );
    const onDemandClassOnly = PERSONAL_BOOKINGS.find(
      (booking) =>
        booking.timing === "onDemand" &&
        booking.service === "pointToPoint" &&
        !booking.vehicleModel,
    );
    const bookedForSomeoneElse = PERSONAL_BOOKINGS.find(
      (booking) =>
        booking.passengerName !== booking.bookingContactName &&
        booking.bookingContactName === PERSONAL_ACCOUNT.name,
    );

    expect(scheduledModel?.reference).toBe("MSR-20261228-1001");
    expect(scheduledModel?.vehicleModel).toBe("Mercedes-Benz E-Class");
    expect(onDemandClassOnly?.reference).toBe("MSR-20270103-1002");
    expect(bookedForSomeoneElse?.passengerName).toBe("Mona El-Masry");
    expect(bookedForSomeoneElse?.bookingContactEmail).toBe(
      PERSONAL_ACCOUNT.email,
    );
  });

  it("rejects malformed references", () => {
    expect(isPersonalTripReference("MSR-2026-1001")).toBe(false);
    expect(isPersonalTripReference("STM-202612-1001")).toBe(false);
    expect(isIndividualReceiptReference("RCP-202612-001")).toBe(false);
    expect(isIndividualReceiptReference("MSR-202612-1001")).toBe(false);
  });
});

describe("personal booking selectors", () => {
  it("summarizes total, upcoming/active, completed and cancelled bookings", () => {
    expect(getPersonalBookingSummary()).toEqual({
      totalBookings: 6,
      upcomingBookings: 3,
      completedBookings: 2,
      cancelledBookings: 1,
    });
    expect(getPersonalBookingSummary([])).toEqual({
      totalBookings: 0,
      upcomingBookings: 0,
      completedBookings: 0,
      cancelledBookings: 0,
    });
  });

  it("returns the earliest booked trip as the next upcoming trip", () => {
    const next = getNextUpcomingBooking();
    expect(next?.reference).toBe("MSR-20261228-1001");
    expect(next?.status).toBe("booked");

    // In-progress trips are active but never the next upcoming trip.
    const withoutUpcoming = PERSONAL_BOOKINGS.filter(
      (booking) => booking.status !== "booked",
    );
    expect(getNextUpcomingBooking(withoutUpcoming)).toBeNull();
    expect(getNextUpcomingBooking([])).toBeNull();
  });

  it("sorts newest booked first without mutating fixtures", () => {
    const snapshot = PERSONAL_BOOKINGS.map((booking) => booking.id);
    expect(
      sortPersonalBookingsNewestFirst(PERSONAL_BOOKINGS).map(
        (booking) => booking.reference,
      ),
    ).toEqual([
      "MSR-20261228-1001",
      "MSR-20261222-1003",
      "MSR-20270103-1002",
      "MSR-20261210-1004",
      "MSR-20261205-1006",
      "MSR-20261128-1005",
    ]);
    expect(PERSONAL_BOOKINGS.map((booking) => booking.id)).toEqual(snapshot);
  });

  it("filters by lifecycle status and case-insensitive search terms", () => {
    expect(PERSONAL_BOOKING_STATUS_FILTERS).toEqual([
      "all",
      "booked",
      "inProgress",
      "completed",
      "cancelled",
    ]);

    expect(
      filterPersonalBookings({
        status: "booked",
        query: "",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261228-1001", "MSR-20270103-1002"]);
    expect(
      filterPersonalBookings({
        status: "inProgress",
        query: "",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261222-1003"]);
    expect(
      filterPersonalBookings({
        status: "completed",
        query: "",
      }),
    ).toHaveLength(2);
    expect(
      filterPersonalBookings({
        status: "cancelled",
        query: "",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261205-1006"]);

    expect(
      filterPersonalBookings({
        status: "all",
        query: "MONA",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261222-1003"]);
    expect(
      filterPersonalBookings({
        status: "all",
        query: "rcp-202701-1002",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20270103-1002"]);
    expect(
      filterPersonalBookings({
        status: "all",
        query: "smart village",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261205-1006"]);
    expect(
      filterPersonalBookings({
        status: "all",
        query: "airport",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261228-1001", "MSR-20261128-1005"]);
    expect(
      filterPersonalBookings({
        status: "completed",
        query: "claire",
      }).map((booking) => booking.reference),
    ).toEqual(["MSR-20261128-1005"]);
    expect(
      filterPersonalBookings({
        status: "all",
        query: "no-such-booking",
      }),
    ).toEqual([]);
  });

  it("detects active filters without trimming away real query text", () => {
    expect(
      hasActivePersonalBookingFilters(DEFAULT_PERSONAL_BOOKING_FILTERS),
    ).toBe(false);
    expect(
      hasActivePersonalBookingFilters({ status: "all", query: "   " }),
    ).toBe(false);
    expect(
      hasActivePersonalBookingFilters({ status: "booked", query: "" }),
    ).toBe(true);
    expect(
      hasActivePersonalBookingFilters({ status: "all", query: "  mona " }),
    ).toBe(true);
  });
});
