import {
  TRIP_LIFECYCLE_STATUSES,
  type CorporateRole,
  type CorporateTrip,
  type TripLifecycleStatus,
} from "./types";
import {
  MEMBERS,
  ORGANIZATION,
  ROLE_MEMBER_ID,
  STATEMENT_MONTH,
  TRIPS,
} from "./fixtures";

export interface TripSummary {
  totalTrips: number;
  activeTrips: number;
  completedTrips: number;
  monthlyPaidSpendUsd: number;
}

export const BOOKING_MONTHS = [STATEMENT_MONTH, "2026-11"] as const;

export type BookingMonth = (typeof BOOKING_MONTHS)[number];

export const TRIP_STATUS_FILTERS = ["all", ...TRIP_LIFECYCLE_STATUSES] as const;

export type TripStatusFilter = (typeof TRIP_STATUS_FILTERS)[number];

export interface TripFilters {
  month: BookingMonth | "all";
  status: TripStatusFilter;
  query: string;
}

export const DEFAULT_TRIP_FILTERS: TripFilters = {
  month: STATEMENT_MONTH,
  status: "all",
  query: "",
};

export function hasActiveTripFilters(filters: TripFilters): boolean {
  return (
    filters.month !== DEFAULT_TRIP_FILTERS.month ||
    filters.status !== DEFAULT_TRIP_FILTERS.status ||
    filters.query.trim() !== ""
  );
}

function sortNewestFirst(trips: readonly CorporateTrip[]): CorporateTrip[] {
  return [...trips].sort(
    (a, b) =>
      b.bookedAt.localeCompare(a.bookedAt) ||
      b.reference.localeCompare(a.reference),
  );
}

function tenantScopedTrips(
  role: CorporateRole,
  trips: readonly CorporateTrip[],
): CorporateTrip[] {
  const memberId = ROLE_MEMBER_ID[role];
  return trips.filter(
    (trip) =>
      trip.organizationId === ORGANIZATION.id &&
      (role === "admin" || trip.requesterId === memberId),
  );
}

/** Booked and in-progress trips are active; completed and cancelled are not. */
export function isActiveStatus(status: TripLifecycleStatus): boolean {
  return status === "booked" || status === "inProgress";
}

export function getMemberForRole(role: CorporateRole) {
  const member = MEMBERS.find((item) => item.id === ROLE_MEMBER_ID[role]);
  if (!member) {
    throw new Error(`No simulated member is mapped to the ${role} role.`);
  }
  return member;
}

/** Trips in the statement month, newest first. */
export function statementTrips(
  trips: readonly CorporateTrip[] = TRIPS,
  month: string = STATEMENT_MONTH,
): CorporateTrip[] {
  return sortNewestFirst(
    trips.filter((trip) => trip.bookedAt.startsWith(month)),
  );
}

/**
 * Tenant-scoped trips for the active role: admins see the whole organization,
 * employees see only trips they requested (which may be for another passenger).
 */
export function scopedTrips(
  role: CorporateRole,
  trips: readonly CorporateTrip[] = TRIPS,
  month: string = STATEMENT_MONTH,
): CorporateTrip[] {
  return sortNewestFirst(
    tenantScopedTrips(role, trips).filter((trip) =>
      trip.bookedAt.startsWith(month),
    ),
  );
}

/** Every trip visible to the active role across all booking months. */
export function roleScopedTrips(
  role: CorporateRole,
  trips: readonly CorporateTrip[] = TRIPS,
): CorporateTrip[] {
  return sortNewestFirst(tenantScopedTrips(role, trips));
}

/**
 * Applies the role boundary before any in-memory booking-month, lifecycle
 * status or text filter. Search text is never serialized into URLs or storage.
 */
export function filterTrips(
  role: CorporateRole,
  filters: TripFilters = DEFAULT_TRIP_FILTERS,
  trips: readonly CorporateTrip[] = TRIPS,
): CorporateTrip[] {
  const query = filters.query.trim().toLowerCase();
  return roleScopedTrips(role, trips).filter((trip) => {
    if (filters.month !== "all" && !trip.bookedAt.startsWith(filters.month)) {
      return false;
    }
    if (filters.status !== "all" && trip.status !== filters.status) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [
      trip.reference,
      trip.passengerName,
      trip.requesterName,
      trip.from,
      trip.to,
    ].some((value) => value.toLowerCase().includes(query));
  });
}

/** Finds a trip only when it is authorized for the simulated role. */
export function findAuthorizedTrip(
  role: CorporateRole,
  tripId: string,
  trips: readonly CorporateTrip[] = TRIPS,
): CorporateTrip | undefined {
  const memberId = ROLE_MEMBER_ID[role];
  return trips.find(
    (trip) =>
      trip.id === tripId &&
      trip.organizationId === ORGANIZATION.id &&
      (role === "admin" || trip.requesterId === memberId),
  );
}

export function summarizeTrips(trips: readonly CorporateTrip[]): TripSummary {
  // Gross online payments for the statement month. Every fixture trip is paid
  // at booking, so cancelled fares are still counted; refunds are outside this
  // simulation and are not netted.
  return trips.reduce<TripSummary>(
    (summary, trip) => ({
      totalTrips: summary.totalTrips + 1,
      activeTrips: summary.activeTrips + (isActiveStatus(trip.status) ? 1 : 0),
      completedTrips:
        summary.completedTrips + (trip.status === "completed" ? 1 : 0),
      monthlyPaidSpendUsd:
        summary.monthlyPaidSpendUsd +
        (trip.paymentStatus === "paid" ? trip.fareUsd : 0),
    }),
    {
      totalTrips: 0,
      activeTrips: 0,
      completedTrips: 0,
      monthlyPaidSpendUsd: 0,
    },
  );
}

export function workspaceSummary(
  role: CorporateRole,
  trips: readonly CorporateTrip[] = TRIPS,
): TripSummary {
  return summarizeTrips(scopedTrips(role, trips));
}
