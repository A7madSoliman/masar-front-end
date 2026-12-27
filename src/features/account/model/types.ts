import type { Service, Timing, VehicleClassId } from "@/features/booking";
import type {
  AccountPaymentRecordStatusApi,
  IndividualReceiptSnapshotApiDto,
} from "@/lib/api/account";

/** Personal trip lifecycle. Payment is a separate concern. */
export const PERSONAL_BOOKING_STATUSES = [
  "booked",
  "inProgress",
  "completed",
  "cancelled",
] as const;

export type PersonalBookingStatus = (typeof PERSONAL_BOOKING_STATUSES)[number];

/** Every personal booking is prepaid online at booking time. */
export type PersonalPaymentStatus = "paid";

/** `MSR-YYYYMMDD-NNNN` booking reference. */
export type PersonalTripReference = `MSR-${string}-${string}`;

/** Unique individual prepaid receipt reference `RCP-YYYYMM-NNNN`. */
export type IndividualReceiptReference = `RCP-${string}-${string}`;

export const PERSONAL_TRIP_REFERENCE_PATTERN = /^MSR-\d{8}-\d{4}$/;
export const INDIVIDUAL_RECEIPT_REFERENCE_PATTERN = /^RCP-\d{6}-\d{4}$/;

export function isPersonalTripReference(
  value: string,
): value is PersonalTripReference {
  return PERSONAL_TRIP_REFERENCE_PATTERN.test(value);
}

export function isIndividualReceiptReference(
  value: string,
): value is IndividualReceiptReference {
  return INDIVIDUAL_RECEIPT_REFERENCE_PATTERN.test(value);
}

export interface PersonalBookingSummary {
  totalBookings: number;
  upcomingBookings: number;
  completedBookings: number;
  cancelledBookings: number;
}

export interface AccountPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IndividualReceiptPayment {
  id: string;
  status: AccountPaymentRecordStatusApi;
  paymentStatus: PersonalPaymentStatus;
  provider: string;
  paidAt: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
}

/**
 * A personal prepaid booking returned by `/api/v1/account/*`.
 * Monetary amounts stay in authoritative integer cents (`fareCents`).
 */
export interface PersonalBooking {
  id: string;
  reference: string;
  /** Unique individual prepaid receipt for this single booking, if issued. */
  receiptReference: string | null;
  status: PersonalBookingStatus;
  paymentStatus: PersonalPaymentStatus;
  passengerName: string;
  bookingContactName: string;
  bookingContactEmail: string;
  bookingContactPhone: string;
  from: string;
  /** Nullable for hourly bookings without a fixed dropoff destination. */
  to: string | null;
  /** Scheduled or requested pickup instant in UTC; display in Africa/Cairo. */
  scheduledAt: string;
  bookedAt: string;
  service: Service;
  timing: Timing;
  vehicleClassId: VehicleClassId;
  vehicleClassName: string;
  /** Only present when a scheduled trip was confirmed with a specific model. */
  vehicleModel: string | null;
  /** Authoritative prepaid fare in integer cents (e.g. 18000 = $180). */
  fareCents: number;
  currency: string;
  /** Only present for hourly service bookings. */
  hours: number | null;
  isAirportPickup: boolean;
  flightNumber: string | null;
}

export interface PersonalBookingDetail extends PersonalBooking {
  payment: IndividualReceiptPayment | null;
}

export type IndividualReceiptSnapshot = IndividualReceiptSnapshotApiDto;

export interface IndividualReceiptListItem {
  id: string;
  receiptReference: string;
  tripId: string;
  paymentId: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
  payment: IndividualReceiptPayment;
  trip: {
    id: string;
    reference: string;
    status: PersonalBookingStatus;
    service: Service;
    timing: Timing;
    from: string;
    to: string | null;
    hours: number | null;
    scheduledAt: string;
    bookedAt: string;
    vehicleClassId: VehicleClassId;
    vehicleClassName: string;
    vehicleModel: string | null;
    passengerName: string;
  };
}

export interface IndividualReceiptDetail {
  id: string;
  receiptReference: string;
  tripId: string;
  paymentId: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
  payment: IndividualReceiptPayment;
  trip: IndividualReceiptListItem["trip"] & {
    bookingContactName: string;
    bookingContactEmail: string;
    bookingContactPhone: string;
    isAirportPickup: boolean;
    flightNumber: string | null;
  };
  snapshot: IndividualReceiptSnapshot;
}

export interface PersonalBookingDetailBundle {
  booking: PersonalBookingDetail;
  receipt: IndividualReceiptDetail | null;
}
