import type { Service, Timing, VehicleClassId } from "@/features/booking";

/** Trip lifecycle shown in the corporate workspace. Payment is a separate concern. */
export const TRIP_LIFECYCLE_STATUSES = [
  "booked",
  "inProgress",
  "completed",
  "cancelled",
] as const;

export type TripLifecycleStatus = (typeof TRIP_LIFECYCLE_STATUSES)[number];

/** Every corporate trip is paid online at booking time; no postpaid credit exists. */
export type PaymentStatus = "paid";

export type CorporateRole = "admin" | "employee";

export const MEMBER_STATUSES = ["active", "pending", "disabled"] as const;

export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export interface CorporatePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Organization {
  id: string;
  name: string;
  /** Optional corporate tax identifier shown on admin-only statements. */
  taxId: string | null;
}

export interface CorporateMemberSummary {
  total: number;
  active: number;
  pending: number;
  disabled: number;
  activeAdmins: number;
}

export interface CorporateMember {
  id: string;
  organizationId: Organization["id"];
  userId: string | null;
  name: string;
  displayName: string | null;
  /** Normalized lowercase work email. */
  email: string;
  role: CorporateRole;
  status: MemberStatus;
  tripCount: number;
  isLastActiveAdmin: boolean;
  /** ISO instant when the current pending invitation was sent. */
  invitedAt: string | null;
  joinedAt: string | null;
  createdAt: string;
}

/** `MSR-YYYYMMDD-NNNN` booking reference. */
export type TripReference = `MSR-${string}-${string}`;

export const TRIP_REFERENCE_PATTERN = /^MSR-\d{8}-\d{4}$/;

export function isTripReference(value: string): value is TripReference {
  return TRIP_REFERENCE_PATTERN.test(value);
}

export interface CorporateTripReceiptSummary {
  id: string;
  receiptReference: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
}

/**
 * A tenant-scoped corporate trip. `requesterName` is the member who booked it,
 * which may differ from `passengerName` when `bookedForSomeoneElse` is true.
 */
export interface CorporateTrip {
  id: string;
  organizationId: Organization["id"];
  reference: string;
  requesterId: CorporateMember["id"] | null;
  requesterName: string;
  passengerName: string;
  passengerPhone: string | null;
  bookedForSomeoneElse: boolean;
  from: string;
  to: string | null;
  status: TripLifecycleStatus;
  paymentStatus: PaymentStatus;
  /** Scheduled pickup instant in UTC; display it in the Africa/Cairo timezone. */
  scheduledAt: string;
  bookedAt: string;
  service: Service;
  timing: Timing;
  hours: number | null;
  vehicleClassId: VehicleClassId;
  vehicleClassName: string;
  /** Only present when the scheduled trip was confirmed with a specific model. */
  vehicleModel: string | null;
  /** Unique individual prepaid receipt reference for the trip, when issued. */
  receiptReference: string | null;
  /** Authoritative fare in integer currency cents, formatted with `formatUsdFromCents`. */
  fareCents: number;
  currency: string;
  isAirportPickup: boolean;
  flightNumber: string | null;
}

export interface CorporateTripDetail extends CorporateTrip {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  receipt: CorporateTripReceiptSummary | null;
}

export interface CorporateOverviewSummary {
  totalTrips: number;
  activeTrips: number;
  completedTrips: number;
  cancelledTrips: number;
  /** Omitted for non-admin corporate roles. */
  monthlyPaidSpendCents?: number;
  currency?: string;
}

/** Monthly corporate expense statement cycle derived from the statement month. */
export type ExpenseStatementCycle = "current" | "closed";

/** `STM-YYYY-MM` prepaid monthly statement identifier. */
export type ExpenseStatementId = `STM-${string}`;

/**
 * Summary of a prepaid monthly expense statement returned by the list endpoint.
 * Constituent trips are fetched separately by the statement detail endpoint.
 */
export interface ExpenseStatementSummary {
  id: ExpenseStatementId;
  month: string;
  organizationId: Organization["id"];
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  cycle: ExpenseStatementCycle;
  paymentStatus: PaymentStatus;
  currency: string;
  tripCount: number;
  completedCount: number;
  cancelledCount: number;
  totalPaidCents: number;
  cancelledFareCents: number;
}

/**
 * Full prepaid monthly expense statement including constituent trips.
 */
export interface ExpenseStatement extends ExpenseStatementSummary {
  trips: CorporateTrip[];
}
