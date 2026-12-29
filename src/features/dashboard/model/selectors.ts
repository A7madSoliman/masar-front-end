import { TRIP_LIFECYCLE_STATUSES, type TripLifecycleStatus } from "./types";

export {
  DEFAULT_MEMBER_FILTERS,
  hasActiveMemberFilters,
  isValidMemberEmail,
  MEMBER_STATUS_FILTERS,
  normalizeMemberEmail,
  validateInviteMemberInput,
} from "./members";
export type {
  InviteMemberInput,
  InviteValidationError,
  MemberFilters,
  MemberStatusFilter,
  MemberSummary,
} from "./members";

export const TRIP_STATUS_FILTERS = ["all", ...TRIP_LIFECYCLE_STATUSES] as const;

export type TripStatusFilter = (typeof TRIP_STATUS_FILTERS)[number];

export interface TripFilters {
  month: string;
  status: TripStatusFilter;
  query: string;
}

export const DEFAULT_TRIP_FILTERS: TripFilters = {
  month: "all",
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

/** Booked and in-progress trips are active; completed and cancelled are not. */
export function isActiveStatus(status: TripLifecycleStatus): boolean {
  return status === "booked" || status === "inProgress";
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
