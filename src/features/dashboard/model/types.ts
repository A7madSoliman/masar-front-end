import type { Service, VehicleClassId } from "@/features/booking";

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

export interface Organization {
  id: string;
  name: string;
  /** Simulated tax identifier shown on corporate statements only. */
  taxId: string;
}

export interface CorporateMember {
  id: string;
  organizationId: Organization["id"];
  name: string;
  /** Normalized lowercase work email. */
  email: string;
  role: CorporateRole;
  status: MemberStatus;
  /** ISO instant when the current pending invitation was sent. */
  invitedAt?: string;
}

/** `MSR-YYYYMMDD-NNNN` booking reference. */
export type TripReference = `MSR-${string}-${string}`;

export const TRIP_REFERENCE_PATTERN = /^MSR-\d{8}-\d{4}$/;

export function isTripReference(value: string): value is TripReference {
  return TRIP_REFERENCE_PATTERN.test(value);
}

/**
 * A tenant-scoped corporate trip. `requesterName` is the member who booked it,
 * which may differ from `passengerName` when booking for an executive.
 */
export interface CorporateTrip {
  id: string;
  organizationId: Organization["id"];
  reference: TripReference;
  requesterId: CorporateMember["id"];
  requesterName: string;
  passengerId: string;
  passengerName: string;
  from: string;
  to: string;
  status: TripLifecycleStatus;
  paymentStatus: PaymentStatus;
  /** Scheduled pickup instant in UTC; display it in the Africa/Cairo timezone. */
  scheduledAt: string;
  service: Service;
  vehicleClassId: VehicleClassId;
  /** Only present when the scheduled trip was confirmed with a specific model. */
  vehicleModel?: string;
  /** Unique individual prepaid receipt reference for the trip. */
  receiptReference: string;
  /** Whole illustrative US dollars, formatted with `formatIllustrativeUsd`. */
  fareUsd: number;
  bookedAt: string;
}

/** Monthly corporate expense statement cycle derived from the statement month. */
export type ExpenseStatementCycle = "current" | "closed";

/** `STM-YYYY-MM` prepaid monthly statement identifier. */
export type ExpenseStatementId = `STM-${string}`;

/**
 * A prepaid monthly expense statement aggregated purely from the
 * organization's trips booked in the statement month. Every trip is paid
 * online at booking, so no postpaid balance exists.
 */
export interface ExpenseStatement {
  id: ExpenseStatementId;
  month: string;
  organizationId: Organization["id"];
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  cycle: ExpenseStatementCycle;
  paymentStatus: PaymentStatus;
  tripCount: number;
  completedCount: number;
  cancelledCount: number;
  totalPaidUsd: number;
  trips: CorporateTrip[];
}
