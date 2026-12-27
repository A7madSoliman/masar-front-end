import { PERSONAL_BOOKING_STATUSES } from "./types";

export const PERSONAL_BOOKING_STATUS_FILTERS = [
  "all",
  ...PERSONAL_BOOKING_STATUSES,
] as const;

export type PersonalBookingStatusFilter =
  (typeof PERSONAL_BOOKING_STATUS_FILTERS)[number];

export const PERSONAL_BOOKING_SORTS = [
  "bookedAt_desc",
  "bookedAt_asc",
  "scheduledAt_desc",
  "scheduledAt_asc",
] as const;

export type PersonalBookingSort = (typeof PERSONAL_BOOKING_SORTS)[number];

export interface PersonalBookingFilters {
  status: PersonalBookingStatusFilter;
  query: string;
  sort: PersonalBookingSort;
}

export const DEFAULT_PERSONAL_BOOKING_FILTERS: PersonalBookingFilters = {
  status: "all",
  query: "",
  sort: "bookedAt_desc",
};

export function hasActivePersonalBookingFilters(
  filters: Pick<PersonalBookingFilters, "status" | "query"> &
    Partial<Pick<PersonalBookingFilters, "sort">>,
): boolean {
  return (
    filters.status !== DEFAULT_PERSONAL_BOOKING_FILTERS.status ||
    filters.query.trim() !== "" ||
    (filters.sort !== undefined &&
      filters.sort !== DEFAULT_PERSONAL_BOOKING_FILTERS.sort)
  );
}
