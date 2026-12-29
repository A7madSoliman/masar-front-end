import type { AppLocale } from "@/lib/i18n/routing";
import { formatStatementMonth, formatStatementPeriodRange } from "./format";
import {
  TRIP_LIFECYCLE_STATUSES,
  type CorporateRole,
  type CorporateTrip,
  type ExpenseStatement,
  type ExpenseStatementId,
  type TripLifecycleStatus,
} from "./types";
import {
  MEMBERS,
  ORGANIZATION,
  ROLE_MEMBER_ID,
  STATEMENT_MONTH,
  TRIPS,
} from "./fixtures";

export {
  cancelInvitation,
  changeMemberRole,
  DEFAULT_MEMBER_FILTERS,
  disableMember,
  filterMembers,
  getMemberSummary,
  getMemberTripCount,
  hasActiveMemberFilters,
  inviteMember,
  isLastActiveAdmin,
  MEMBER_STATUS_FILTERS,
  reactivateMember,
  resendInvitation,
} from "./members";
export type {
  InviteMemberInput,
  MemberFilters,
  MemberMutationError,
  MemberMutationResult,
  MemberStatusFilter,
  MemberSummary,
} from "./members";

export interface TripSummary {
  totalTrips: number;
  activeTrips: number;
  completedTrips: number;
  monthlyPaidSpendCents: number;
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
      trip.to ?? "",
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
      monthlyPaidSpendCents:
        summary.monthlyPaidSpendCents +
        (trip.paymentStatus === "paid" ? trip.fareCents : 0),
    }),
    {
      totalTrips: 0,
      activeTrips: 0,
      completedTrips: 0,
      monthlyPaidSpendCents: 0,
    },
  );
}

export function workspaceSummary(
  role: CorporateRole,
  trips: readonly CorporateTrip[] = TRIPS,
): TripSummary {
  return summarizeTrips(scopedTrips(role, trips));
}

export interface ExpenseStatementFilters {
  /** "all" or a statement month such as "2026-11". */
  period: string;
  query: string;
}

export const DEFAULT_EXPENSE_STATEMENT_FILTERS: ExpenseStatementFilters = {
  period: "all",
  query: "",
};

export function hasActiveExpenseStatementFilters(
  filters: ExpenseStatementFilters,
): boolean {
  return (
    filters.period !== DEFAULT_EXPENSE_STATEMENT_FILTERS.period ||
    filters.query.trim() !== ""
  );
}

function statementPeriodBounds(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year!, monthNumber!, 0)).getUTCDate();
  const issuedAt =
    month === STATEMENT_MONTH
      ? `${month}-01T00:00:00Z`
      : new Date(Date.UTC(year!, monthNumber!, 1))
          .toISOString()
          .replace(".000Z", "Z");

  return {
    periodStart: `${month}-01T00:00:00Z`,
    periodEnd: `${month}-${String(lastDay).padStart(2, "0")}T23:59:59Z`,
    issuedAt,
  };
}

function buildExpenseStatement(
  month: string,
  monthTrips: readonly CorporateTrip[],
): ExpenseStatement {
  const trips = sortNewestFirst(monthTrips);
  const bounds = statementPeriodBounds(month);

  return {
    id: `STM-${month}` as ExpenseStatementId,
    month,
    organizationId: ORGANIZATION.id,
    ...bounds,
    cycle: month === STATEMENT_MONTH ? "current" : "closed",
    paymentStatus: "paid",
    currency: "USD",
    tripCount: trips.length,
    completedCount: trips.filter((trip) => trip.status === "completed").length,
    cancelledCount: trips.filter((trip) => trip.status === "cancelled").length,
    totalPaidCents: trips.reduce(
      (sum, trip) => sum + (trip.paymentStatus === "paid" ? trip.fareCents : 0),
      0,
    ),
    cancelledFareCents: trips.reduce(
      (sum, trip) =>
        sum +
        (trip.paymentStatus === "paid" && trip.status === "cancelled"
          ? trip.fareCents
          : 0),
      0,
    ),
    trips,
  };
}

/**
 * Derives prepaid monthly statements purely from the tenant's trips grouped by
 * UTC booking month, newest first. No separate statement fixture exists, so
 * statement totals always reconcile with `summarizeTrips` and `filterTrips`.
 */
export function getExpenseStatements(
  trips: readonly CorporateTrip[] = TRIPS,
): ExpenseStatement[] {
  const byMonth = new Map<string, CorporateTrip[]>();

  for (const trip of trips) {
    if (trip.organizationId !== ORGANIZATION.id) {
      continue;
    }
    const month = trip.bookedAt.slice(0, 7);
    const bucket = byMonth.get(month);
    if (bucket) {
      bucket.push(trip);
    } else {
      byMonth.set(month, [trip]);
    }
  }

  return [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, monthTrips]) => buildExpenseStatement(month, monthTrips));
}

export function getExpenseStatementIds(
  trips: readonly CorporateTrip[] = TRIPS,
): ExpenseStatementId[] {
  return getExpenseStatements(trips).map((statement) => statement.id);
}

export function findExpenseStatementById(
  id: string,
  trips: readonly CorporateTrip[] = TRIPS,
): ExpenseStatement | undefined {
  return getExpenseStatements(trips).find((statement) => statement.id === id);
}

/**
 * Applies in-memory period and case-insensitive search filters across statement
 * IDs and localized period labels. Filter text is never serialized.
 */
export function filterExpenseStatements(
  filters: ExpenseStatementFilters = DEFAULT_EXPENSE_STATEMENT_FILTERS,
  statements: readonly ExpenseStatement[] = getExpenseStatements(),
  locale: AppLocale = "en",
): ExpenseStatement[] {
  const query = filters.query.trim().toLowerCase();

  return statements.filter((statement) => {
    if (filters.period !== "all" && statement.month !== filters.period) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [
      statement.id,
      statement.month,
      formatStatementMonth(locale, statement.month),
      formatStatementPeriodRange(locale, statement.month),
    ].some((value) => value.toLowerCase().includes(query));
  });
}
