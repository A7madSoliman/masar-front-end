import type { Service, Timing, VehicleClassId } from "@/features/booking";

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

export interface PersonalAccount {
  id: string;
  name: string;
  email: string;
}

/**
 * A personal prepaid booking. `passengerName` may differ from the booking
 * contact when the customer books for a family member or guest.
 */
export interface PersonalBooking {
  id: string;
  reference: PersonalTripReference;
  /** Unique individual prepaid receipt for this single booking. */
  receiptReference: IndividualReceiptReference;
  status: PersonalBookingStatus;
  paymentStatus: PersonalPaymentStatus;
  passengerName: string;
  bookingContactName: string;
  bookingContactEmail: string;
  from: string;
  to: string;
  /** Scheduled or requested pickup instant in UTC; display in Africa/Cairo. */
  scheduledAt: string;
  bookedAt: string;
  service: Service;
  timing: Timing;
  vehicleClassId: VehicleClassId;
  /** Only present when a scheduled trip was confirmed with a specific model. */
  vehicleModel?: string;
  /** Whole illustrative US dollars, formatted with `formatIllustrativeUsd`. */
  paidUsd: number;
  /** Only present for hourly service bookings. */
  hours?: number;
}
