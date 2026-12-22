import type {
  CorporateRole,
  CorporateTrip,
  TripLifecycleStatus,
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
  return trips
    .filter((trip) => trip.bookedAt.startsWith(month))
    .sort(
      (a, b) =>
        b.bookedAt.localeCompare(a.bookedAt) ||
        b.reference.localeCompare(a.reference),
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
  const memberId = ROLE_MEMBER_ID[role];
  return statementTrips(trips, month).filter(
    (trip) =>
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
