import { ApiClientError, apiRequest } from "./client";

export type BookingServiceType = "pointToPoint" | "hourly";
export type BookingTimingType = "scheduled" | "onDemand";
export type BookingScopeType = "personal" | "corporate";
export type BookingPricingKind = "fixedPackage" | "customQuote";
export type BookingHoldStatusType =
  "active" | "consumed" | "expired" | "released";
export type PaymentSimulateOutcome = "success" | "failure" | "cancellation";
export type SafeCardBrand = "visa" | "mastercard" | "amex" | "card";
export type BookingPackageId = string;

export interface FleetCapacityClassApiDto {
  slug: string;
  maxPassengers: number;
  maxLuggage: number;
}

export interface BookingFleetCapacityApiDto {
  maxPassengers: number;
  maxLuggage: number;
  classes: FleetCapacityClassApiDto[];
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isValidFleetCapacityClass(
  value: unknown,
): value is FleetCapacityClassApiDto {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.slug === "string" &&
    record.slug.trim().length > 0 &&
    isNonNegativeInteger(record.maxPassengers) &&
    isNonNegativeInteger(record.maxLuggage)
  );
}

export function isValidBookingFleetCapacity(
  value: unknown,
): value is BookingFleetCapacityApiDto {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    isNonNegativeInteger(record.maxPassengers) &&
    isNonNegativeInteger(record.maxLuggage) &&
    Array.isArray(record.classes) &&
    record.classes.every(isValidFleetCapacityClass)
  );
}

export interface FareBreakdownDto {
  baseCents: number;
  routeFactorCents: number;
  packageSupplementCents: number;
  onDemandPremiumCents: number;
  modelDeltaCents: number;
  totalCents: number;
}

export interface SearchVehicleModelApiDto {
  id: string;
  slug: string;
  displayName: string;
  priceDeltaCents: number;
  fareCents: number;
  fareBreakdown: FareBreakdownDto;
  available: boolean;
}

export interface SearchVehicleClassApiDto {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  nameFr: string;
  maxPassengers: number;
  maxLuggage: number;
  eligibleForCapacity: boolean;
  available: boolean;
  availableUnits: number;
  fareCents: number;
  fareBreakdown: FareBreakdownDto;
  currency: string;
  pricingKind: BookingPricingKind;
  models: SearchVehicleModelApiDto[];
}

export interface SearchBookingFleetPayload {
  service: BookingServiceType;
  timing: BookingTimingType;
  pickupLocation: string;
  dropoffLocation?: string | null;
  hours?: number | null;
  scheduledAt?: string | null;
  passengers: number;
  luggage: number;
  packageId?: BookingPackageId | null;
}

export interface SearchBookingFleetResponse {
  resultStatus: "ready" | "empty";
  emptyReason: "capacity" | "availability" | null;
  pricingKind: BookingPricingKind;
  packageId: BookingPackageId | null;
  currency: string;
  service: BookingServiceType;
  timing: BookingTimingType;
  scheduledAt: string;
  quoteGeneratedAt: string;
  classes: SearchVehicleClassApiDto[];
}

export interface RevalidateBookingSelectionPayload extends SearchBookingFleetPayload {
  vehicleClassId: string;
  vehicleModelId?: string | null;
  expectedFareCents?: number;
}

export interface RevalidateBookingSelectionResponse {
  revalidationStatus: "valid" | "priceChanged";
  available: true;
  priceChanged: boolean;
  previousFareCents: number | null;
  fareDeltaCents: number;
  fareCents: number;
  currency: string;
  pricingKind: BookingPricingKind;
  packageId: BookingPackageId | null;
  fareBreakdown: FareBreakdownDto;
  service: BookingServiceType;
  timing: BookingTimingType;
  scheduledAt: string;
  revalidatedAt: string;
  vehicleClass: {
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
    nameFr: string;
    maxPassengers: number;
    maxLuggage: number;
    availableUnits: number;
  };
  vehicleModel: {
    id: string;
    slug: string;
    displayName: string;
    priceDeltaCents: number;
  } | null;
}

export interface CreateBookingHoldPayload extends RevalidateBookingSelectionPayload {
  scope?: BookingScopeType;
  organizationId?: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  passengerName?: string | null;
  passengerPhone?: string | null;
  isAirportPickup?: boolean;
  flightNumber?: string | null;
}

export interface BookingHoldApiDto {
  id: string;
  scope: BookingScopeType;
  organizationId: string | null;
  status: BookingHoldStatusType;
  service: BookingServiceType;
  timing: BookingTimingType;
  pickupLocation: string;
  dropoffLocation: string | null;
  hours: number | null;
  scheduledAt: string;
  passengers: number;
  luggage: number;
  pricingKind: BookingPricingKind;
  packageId: string | null;
  quotedFareCents: number;
  currency: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  passengerName: string;
  passengerPhone: string | null;
  isAirportPickup: boolean;
  flightNumber: string | null;
  expiresAt: string;
  expiresInMs: number;
  vehicleClass: {
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
    nameFr: string;
  };
  vehicleModel: {
    id: string;
    slug: string;
    displayName: string;
    priceDeltaCents: number;
  } | null;
  createdAt: string;
}

export interface CreateBookingHoldResponse {
  hold: BookingHoldApiDto;
  guestHoldToken: string | null;
}

export interface GetBookingHoldResponse {
  hold: BookingHoldApiDto;
}

export interface ReleaseBookingHoldResponse {
  id: string;
  status: "released" | "expired";
  releasedAt: string;
}

export interface PaymentMethodPayload {
  type: "card";
  brand?: SafeCardBrand;
  last4: string;
  token?: string;
}

export interface SubmitBookingPaymentPayload {
  holdId: string;
  paymentMethod?: PaymentMethodPayload;
  simulateOutcome?: PaymentSimulateOutcome;
}

export interface SubmitBookingPaymentOptions {
  idempotencyKey: string;
  guestHoldToken?: string | null;
}

export interface CheckoutTripApiDto {
  id: string;
  reference: string;
  scope: BookingScopeType;
  organizationId: string | null;
  requesterMemberId: string | null;
  requesterNameSnapshot: string | null;
  status: "booked" | "inProgress" | "completed" | "cancelled";
  paymentStatus: "paid";
  service: BookingServiceType;
  timing: BookingTimingType;
  pickupLocation: string;
  dropoffLocation: string | null;
  hours: number | null;
  scheduledAt: string;
  bookedAt: string;
  vehicleClassSlug: string;
  vehicleClassName: string;
  vehicleModel: string | null;
  pricingKind: BookingPricingKind;
  packageId: string | null;
  fareCents: number;
  currency: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  passengerName: string;
  passengerPhone: string | null;
  isAirportPickup: boolean;
  flightNumber: string | null;
}

export interface CheckoutPaymentApiDto {
  id: string;
  tripId: string;
  bookingHoldId: string | null;
  idempotencyKey: string;
  amountCents: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "cancelled";
  provider: string;
  providerReference: string | null;
  paidAt: string | null;
  card: {
    brand: string;
    last4: string;
  } | null;
}

export interface CheckoutReceiptApiDto {
  id: string;
  tripId: string;
  paymentId: string;
  receiptReference: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
  snapshot: Record<string, unknown>;
}

export interface SubmitBookingPaymentResponse {
  bookingReference: string;
  confirmedAt: string;
  paymentStatus: "paid";
  idempotentReplay: boolean;
  trip: CheckoutTripApiDto;
  payment: CheckoutPaymentApiDto;
  receipt: CheckoutReceiptApiDto;
}

function buildHoldTokenHeaders(
  guestHoldToken?: string | null,
): Record<string, string> | undefined {
  const token = guestHoldToken?.trim();
  if (!token) {
    return undefined;
  }
  return { "X-Hold-Token": token };
}

export async function getBookingFleetCapacity(
  signal?: AbortSignal,
): Promise<BookingFleetCapacityApiDto> {
  const response = await apiRequest<unknown>("/api/v1/booking/fleet-capacity", {
    method: "GET",
    signal,
  });
  if (!isValidBookingFleetCapacity(response)) {
    throw new ApiClientError({
      statusCode: 200,
      code: "INVALID_RESPONSE",
      message: "Received an invalid fleet capacity response from the server",
    });
  }
  return response;
}

export function searchBookingFleet(
  payload: SearchBookingFleetPayload,
  signal?: AbortSignal,
): Promise<SearchBookingFleetResponse> {
  return apiRequest<SearchBookingFleetResponse>("/api/v1/booking/search", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function revalidateBookingSelection(
  payload: RevalidateBookingSelectionPayload,
  signal?: AbortSignal,
): Promise<RevalidateBookingSelectionResponse> {
  return apiRequest<RevalidateBookingSelectionResponse>(
    "/api/v1/booking/revalidate",
    {
      method: "POST",
      body: payload,
      signal,
    },
  );
}

export function createBookingHold(
  payload: CreateBookingHoldPayload,
): Promise<CreateBookingHoldResponse> {
  return apiRequest<CreateBookingHoldResponse>("/api/v1/booking/holds", {
    method: "POST",
    body: payload,
  });
}

export function getBookingHold(
  holdId: string,
  guestHoldToken?: string | null,
  signal?: AbortSignal,
): Promise<GetBookingHoldResponse> {
  return apiRequest<GetBookingHoldResponse>(
    `/api/v1/booking/holds/${encodeURIComponent(holdId)}`,
    {
      method: "GET",
      headers: buildHoldTokenHeaders(guestHoldToken),
      signal,
    },
  );
}

export function releaseBookingHold(
  holdId: string,
  guestHoldToken?: string | null,
  options?: { keepalive?: boolean },
): Promise<ReleaseBookingHoldResponse> {
  return apiRequest<ReleaseBookingHoldResponse>(
    `/api/v1/booking/holds/${encodeURIComponent(holdId)}`,
    {
      method: "DELETE",
      headers: buildHoldTokenHeaders(guestHoldToken),
      keepalive: options?.keepalive,
    },
  );
}

export function submitBookingPayment(
  payload: SubmitBookingPaymentPayload,
  options: SubmitBookingPaymentOptions,
): Promise<SubmitBookingPaymentResponse> {
  const headers: Record<string, string> = {
    "Idempotency-Key": options.idempotencyKey,
  };
  const token = options.guestHoldToken?.trim();
  if (token) {
    headers["X-Hold-Token"] = token;
  }

  return apiRequest<SubmitBookingPaymentResponse>("/api/v1/booking/payments", {
    method: "POST",
    headers,
    body: payload,
  });
}
