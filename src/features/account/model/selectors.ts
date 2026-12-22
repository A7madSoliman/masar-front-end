import { PERSONAL_BOOKINGS } from "./fixtures";
import {
  PERSONAL_BOOKING_STATUSES,
  type PersonalBooking,
  type PersonalBookingStatus,
} from "./types";

export const PERSONAL_BOOKING_STATUS_FILTERS = [
  "all",
  ...PERSONAL_BOOKING_STATUSES,
] as const;

export type PersonalBookingStatusFilter =
  (typeof PERSONAL_BOOKING_STATUS_FILTERS)[number];

export interface PersonalBookingFilters {
  status: PersonalBookingStatusFilter;
  query: string;
}

export const DEFAULT_PERSONAL_BOOKING_FILTERS: PersonalBookingFilters = {
  status: "all",
  query: "",
};

export function hasActivePersonalBookingFilters(
  filters: PersonalBookingFilters,
): boolean {
  return (
    filters.status !== DEFAULT_PERSONAL_BOOKING_FILTERS.status ||
    filters.query.trim() !== ""
  );
}

/** Booked and in-progress trips are upcoming or active. */
export function isActivePersonalBookingStatus(
  status: PersonalBookingStatus,
): boolean {
  return status === "booked" || status === "inProgress";
}

export interface PersonalBookingSummary {
  totalBookings: number;
  upcomingBookings: number;
  completedBookings: number;
  cancelledBookings: number;
}

export function getPersonalBookingSummary(
  bookings: readonly PersonalBooking[] = PERSONAL_BOOKINGS,
): PersonalBookingSummary {
  return bookings.reduce<PersonalBookingSummary>(
    (summary, booking) => ({
      totalBookings: summary.totalBookings + 1,
      upcomingBookings:
        summary.upcomingBookings +
        (isActivePersonalBookingStatus(booking.status) ? 1 : 0),
      completedBookings:
        summary.completedBookings + (booking.status === "completed" ? 1 : 0),
      cancelledBookings:
        summary.cancelledBookings + (booking.status === "cancelled" ? 1 : 0),
    }),
    {
      totalBookings: 0,
      upcomingBookings: 0,
      completedBookings: 0,
      cancelledBookings: 0,
    },
  );
}

/** Returns the earliest booked trip, or null when no upcoming trip exists. */
export function getNextUpcomingBooking(
  bookings: readonly PersonalBooking[] = PERSONAL_BOOKINGS,
): PersonalBooking | null {
  const [next] = bookings
    .filter((booking) => booking.status === "booked")
    .sort(
      (a, b) =>
        a.scheduledAt.localeCompare(b.scheduledAt) ||
        a.reference.localeCompare(b.reference),
    );
  return next ?? null;
}

/** Newest booking first, by booking time and then reference. */
export function sortPersonalBookingsNewestFirst(
  bookings: readonly PersonalBooking[],
): PersonalBooking[] {
  return [...bookings].sort(
    (a, b) =>
      b.bookedAt.localeCompare(a.bookedAt) ||
      b.reference.localeCompare(a.reference),
  );
}

export function getRecentPersonalBookings(
  bookings: readonly PersonalBooking[] = PERSONAL_BOOKINGS,
  limit = 3,
): PersonalBooking[] {
  return sortPersonalBookingsNewestFirst(bookings).slice(0, Math.max(limit, 0));
}

/**
 * Applies in-memory lifecycle status and case-insensitive search across trip
 * reference, receipt reference, passenger, pickup and dropoff. Filter text
 * never enters URLs or Web Storage.
 */
export function filterPersonalBookings(
  filters: PersonalBookingFilters = DEFAULT_PERSONAL_BOOKING_FILTERS,
  bookings: readonly PersonalBooking[] = PERSONAL_BOOKINGS,
): PersonalBooking[] {
  const query = filters.query.trim().toLowerCase();

  return sortPersonalBookingsNewestFirst(bookings).filter((booking) => {
    if (filters.status !== "all" && booking.status !== filters.status) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [
      booking.reference,
      booking.receiptReference,
      booking.passengerName,
      booking.from,
      booking.to,
    ].some((value) => value.toLowerCase().includes(query));
  });
}
