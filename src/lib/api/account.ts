import type { ActiveOrganizationMembership } from "./auth";
import type {
  BookingPricingKind,
  BookingServiceType,
  BookingTimingType,
} from "./booking";
import { apiRequest } from "./client";

export type AccountBookingStatusApi =
  "booked" | "inProgress" | "completed" | "cancelled";

export type AccountBookingStatusFilterApi = "all" | AccountBookingStatusApi;

export type AccountBookingSortApi =
  "bookedAt_desc" | "bookedAt_asc" | "scheduledAt_desc" | "scheduledAt_asc";

export type AccountPaymentRecordStatusApi =
  "pending" | "succeeded" | "failed" | "cancelled";

export interface AccountSignInMethodApiDto {
  id: "email-password" | "google";
  linked: boolean;
}

export interface AccountProfileApiDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  hasPassword: boolean;
  googleLinked: boolean;
  signInMethods: AccountSignInMethodApiDto[];
  memberships: ActiveOrganizationMembership[];
}

export interface PersonalBookingSummaryApiDto {
  totalBookings: number;
  upcomingBookings: number;
  completedBookings: number;
  cancelledBookings: number;
}

export interface PersonalBookingReceiptSummaryApiDto {
  id: string;
  receiptReference: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
}

export interface PersonalBookingApiDto {
  id: string;
  reference: string;
  receiptReference: string | null;
  status: AccountBookingStatusApi;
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
  receipt: PersonalBookingReceiptSummaryApiDto | null;
}

export interface IndividualReceiptPaymentApiDto {
  id: string;
  status: AccountPaymentRecordStatusApi;
  paymentStatus: "paid";
  provider: string;
  paidAt: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
}

export interface IndividualReceiptSnapshotApiDto {
  tripReference: string;
  receiptReference: string;
  scope: "personal";
  passengerName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  pickupLocation: string;
  dropoffLocation: string | null;
  hours: number | null;
  service: BookingServiceType;
  timing: BookingTimingType;
  scheduledAt: string;
  bookedAt: string;
  vehicleClass: string;
  vehicleClassSlug: string;
  vehicleModel: string | null;
  pricingKind: BookingPricingKind;
  packageId: string | null;
  amountCents: number;
  currency: string;
  paymentStatus: "paid";
  provider: string;
  cardBrand: string | null;
  cardLast4: string | null;
}

export interface IndividualReceiptListTripSummaryApiDto {
  id: string;
  reference: string;
  status: AccountBookingStatusApi;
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
  passengerName: string;
}

export interface IndividualReceiptTripSummaryApiDto extends IndividualReceiptListTripSummaryApiDto {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  isAirportPickup: boolean;
  flightNumber: string | null;
}

export interface IndividualReceiptListItemApiDto {
  id: string;
  receiptReference: string;
  tripId: string;
  paymentId: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
  payment: IndividualReceiptPaymentApiDto;
  trip: IndividualReceiptListTripSummaryApiDto;
}

export interface IndividualReceiptApiDto {
  id: string;
  receiptReference: string;
  tripId: string;
  paymentId: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
  payment: IndividualReceiptPaymentApiDto;
  trip: IndividualReceiptTripSummaryApiDto;
  snapshot: IndividualReceiptSnapshotApiDto;
}

export interface PersonalBookingDetailApiDto extends PersonalBookingApiDto {
  payment: IndividualReceiptPaymentApiDto | null;
}

export interface AccountPaginationApiDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GetAccountOverviewResponse {
  summary: PersonalBookingSummaryApiDto;
  nextUpcomingBooking: PersonalBookingApiDto | null;
  recentBookings: PersonalBookingApiDto[];
}

export interface ListAccountBookingsParams {
  page?: number;
  limit?: number;
  status?: AccountBookingStatusFilterApi;
  search?: string;
  sort?: AccountBookingSortApi;
}

export interface ListAccountBookingsResponse {
  bookings: PersonalBookingApiDto[];
  pagination: AccountPaginationApiDto;
}

export interface GetAccountBookingDetailResponse {
  booking: PersonalBookingDetailApiDto;
  receipt: IndividualReceiptApiDto | null;
}

export interface CancelAccountBookingResponse {
  booking: PersonalBookingDetailApiDto;
}

export interface ListAccountReceiptsParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface ListAccountReceiptsResponse {
  receipts: IndividualReceiptListItemApiDto[];
  pagination: AccountPaginationApiDto;
}

export interface GetAccountReceiptDetailResponse {
  receipt: IndividualReceiptApiDto;
}

export interface GetAccountProfileResponse {
  profile: AccountProfileApiDto;
  summary: PersonalBookingSummaryApiDto;
}

export interface UpdateAccountProfilePayload {
  fullName?: string;
  phone?: string | null;
}

export interface UpdateAccountProfileResponse {
  profile: AccountProfileApiDto;
}

export interface ChangeAccountPasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword?: string;
}

export interface ChangeAccountPasswordResponse {
  message: string;
}

export const MAX_ACCOUNT_SEARCH_LENGTH = 100;

function appendQuery(path: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function clampAccountSearch(raw: string | undefined): string {
  if (!raw) {
    return "";
  }
  return raw.trim().slice(0, MAX_ACCOUNT_SEARCH_LENGTH);
}

export function getAccountOverview(
  signal?: AbortSignal,
): Promise<GetAccountOverviewResponse> {
  return apiRequest<GetAccountOverviewResponse>("/api/v1/account/overview", {
    method: "GET",
    signal,
  });
}

export function listAccountBookings(
  params: ListAccountBookingsParams = {},
  signal?: AbortSignal,
): Promise<ListAccountBookingsResponse> {
  const searchParams = new URLSearchParams();
  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }
  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  if (params.status && params.status !== "all") {
    searchParams.set("status", params.status);
  }
  const trimmedSearch = clampAccountSearch(params.search);
  if (trimmedSearch) {
    searchParams.set("search", trimmedSearch);
  }
  if (params.sort) {
    searchParams.set("sort", params.sort);
  }

  return apiRequest<ListAccountBookingsResponse>(
    appendQuery("/api/v1/account/bookings", searchParams),
    {
      method: "GET",
      signal,
    },
  );
}

export function getAccountBookingDetail(
  referenceOrId: string,
  signal?: AbortSignal,
): Promise<GetAccountBookingDetailResponse> {
  return apiRequest<GetAccountBookingDetailResponse>(
    `/api/v1/account/bookings/${encodeURIComponent(referenceOrId.trim())}`,
    {
      method: "GET",
      signal,
    },
  );
}

export function cancelAccountBooking(
  referenceOrId: string,
): Promise<CancelAccountBookingResponse> {
  return apiRequest<CancelAccountBookingResponse>(
    `/api/v1/account/bookings/${encodeURIComponent(referenceOrId.trim())}/cancel`,
    {
      method: "POST",
    },
  );
}

export function listAccountReceipts(
  params: ListAccountReceiptsParams = {},
  signal?: AbortSignal,
): Promise<ListAccountReceiptsResponse> {
  const searchParams = new URLSearchParams();
  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }
  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  const trimmedSearch = clampAccountSearch(params.search);
  if (trimmedSearch) {
    searchParams.set("search", trimmedSearch);
  }

  return apiRequest<ListAccountReceiptsResponse>(
    appendQuery("/api/v1/account/receipts", searchParams),
    {
      method: "GET",
      signal,
    },
  );
}

export function getAccountReceiptDetail(
  idOrReference: string,
  signal?: AbortSignal,
): Promise<GetAccountReceiptDetailResponse> {
  return apiRequest<GetAccountReceiptDetailResponse>(
    `/api/v1/account/receipts/${encodeURIComponent(idOrReference.trim())}`,
    {
      method: "GET",
      signal,
    },
  );
}

export function getAccountProfile(
  signal?: AbortSignal,
): Promise<GetAccountProfileResponse> {
  return apiRequest<GetAccountProfileResponse>("/api/v1/account/profile", {
    method: "GET",
    signal,
  });
}

export function updateAccountProfile(
  payload: UpdateAccountProfilePayload,
): Promise<UpdateAccountProfileResponse> {
  return apiRequest<UpdateAccountProfileResponse>("/api/v1/account/profile", {
    method: "PATCH",
    body: payload,
  });
}

export function changeAccountPassword(
  payload: ChangeAccountPasswordPayload,
): Promise<ChangeAccountPasswordResponse> {
  return apiRequest<ChangeAccountPasswordResponse>(
    "/api/v1/account/change-password",
    {
      method: "POST",
      body: payload,
    },
  );
}
