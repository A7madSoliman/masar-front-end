import type { CorporateRole } from "./auth";
import type {
  BookingPricingKind,
  BookingServiceType,
  BookingTimingType,
} from "./booking";
import { apiRequest } from "./client";

export const MAX_CORPORATE_SEARCH_LENGTH = 100;
export const STATEMENT_ID_REGEX = /^STM-\d{4}-(0[1-9]|1[0-2])$/;

export type CorporateTripStatusApi =
  "booked" | "inProgress" | "completed" | "cancelled";

export type CorporateTripStatusFilterApi = "all" | CorporateTripStatusApi;

export type CorporateTripSortApi =
  "bookedAt_desc" | "bookedAt_asc" | "scheduledAt_desc" | "scheduledAt_asc";

export type CorporateStatementCycleApi = "current" | "closed";

export interface CorporatePaginationApiDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CorporateOrganizationHeaderApiDto {
  id: string;
  name: string;
}

export interface CorporateMembershipHeaderApiDto {
  id: string;
  organizationId: string;
  role: CorporateRole;
  status: "active";
  name: string;
  email: string;
  joinedAt: string | null;
}

export interface CorporateTripReceiptSummaryApiDto {
  id: string;
  receiptReference: string;
  amountCents: number;
  currency: string;
  issuedAt: string;
}

export interface CorporateTripApiDto {
  id: string;
  organizationId: string;
  reference: string;
  receiptReference: string | null;
  requesterMemberId: string | null;
  requesterName: string;
  passengerName: string;
  passengerPhone: string | null;
  bookedForSomeoneElse: boolean;
  status: CorporateTripStatusApi;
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
  isAirportPickup: boolean;
  flightNumber: string | null;
}

export interface CorporateTripDetailApiDto extends CorporateTripApiDto {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  receipt: CorporateTripReceiptSummaryApiDto | null;
}

export interface CorporateOverviewSummaryApiDto {
  totalTrips: number;
  activeTrips: number;
  completedTrips: number;
  cancelledTrips: number;
  monthlyPaidSpendCents?: number;
  currency?: string;
}

export interface GetCorporateOverviewResponse {
  organization: CorporateOrganizationHeaderApiDto;
  membership: CorporateMembershipHeaderApiDto;
  month: string;
  summary: CorporateOverviewSummaryApiDto;
  recentTrips: CorporateTripApiDto[];
}

export interface ListCorporateTripsParams {
  page?: number;
  limit?: number;
  month?: string;
  status?: CorporateTripStatusFilterApi;
  search?: string;
  sort?: CorporateTripSortApi;
  organizationId?: string;
}

export interface ListCorporateTripsResponse {
  trips: CorporateTripApiDto[];
  availableMonths: string[];
  pagination: CorporatePaginationApiDto;
}

export interface GetCorporateTripDetailResponse {
  trip: CorporateTripDetailApiDto;
}

export interface CorporateStatementOrganizationApiDto {
  id: string;
  name: string;
  taxId: string | null;
}

export interface CorporateStatementSummaryApiDto {
  id: `STM-${string}`;
  month: string;
  organizationId: string;
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  cycle: CorporateStatementCycleApi;
  paymentStatus: "paid";
  currency: string;
  tripCount: number;
  completedCount: number;
  cancelledCount: number;
  totalPaidCents: number;
  cancelledFareCents: number;
}

export interface CorporateStatementDetailApiDto extends CorporateStatementSummaryApiDto {
  trips: CorporateTripApiDto[];
}

export interface ListCorporateStatementsParams {
  page?: number;
  limit?: number;
  period?: string;
  search?: string;
  organizationId?: string;
}

export interface ListCorporateStatementsResponse {
  organization: CorporateStatementOrganizationApiDto;
  latestStatement: CorporateStatementSummaryApiDto | null;
  availablePeriods: string[];
  statements: CorporateStatementSummaryApiDto[];
  pagination: CorporatePaginationApiDto;
}

export interface GetCorporateStatementDetailResponse {
  organization: CorporateStatementOrganizationApiDto;
  statement: CorporateStatementDetailApiDto;
}

export interface CorporateRequestOptions {
  organizationId?: string;
  signal?: AbortSignal;
}

export function buildCorporateHeaders(
  organizationId?: string,
): HeadersInit | undefined {
  const trimmed = organizationId?.trim();
  if (!trimmed) {
    return undefined;
  }
  return { "X-Organization-Id": trimmed };
}

export function appendCorporateQuery(
  path: string,
  params: URLSearchParams,
): string {
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function clampCorporateSearch(raw: string | undefined): string {
  if (!raw) {
    return "";
  }
  return raw.trim().slice(0, MAX_CORPORATE_SEARCH_LENGTH);
}

export function getCorporateOverview(
  params: { month?: string; organizationId?: string } = {},
  signal?: AbortSignal,
): Promise<GetCorporateOverviewResponse> {
  const searchParams = new URLSearchParams();
  const trimmedMonth = params.month?.trim();
  if (trimmedMonth) {
    searchParams.set("month", trimmedMonth);
  }

  return apiRequest<GetCorporateOverviewResponse>(
    appendCorporateQuery("/api/v1/corporate/overview", searchParams),
    {
      method: "GET",
      headers: buildCorporateHeaders(params.organizationId),
      signal,
    },
  );
}

export function listCorporateTrips(
  params: ListCorporateTripsParams = {},
  signal?: AbortSignal,
): Promise<ListCorporateTripsResponse> {
  const searchParams = new URLSearchParams();
  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }
  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  const trimmedMonth = params.month?.trim();
  if (trimmedMonth && trimmedMonth !== "all") {
    searchParams.set("month", trimmedMonth);
  }
  if (params.status && params.status !== "all") {
    searchParams.set("status", params.status);
  }
  const trimmedSearch = clampCorporateSearch(params.search);
  if (trimmedSearch) {
    searchParams.set("search", trimmedSearch);
  }
  if (params.sort) {
    searchParams.set("sort", params.sort);
  }

  return apiRequest<ListCorporateTripsResponse>(
    appendCorporateQuery("/api/v1/corporate/trips", searchParams),
    {
      method: "GET",
      headers: buildCorporateHeaders(params.organizationId),
      signal,
    },
  );
}

export function getCorporateTripDetail(
  referenceOrId: string,
  options: CorporateRequestOptions = {},
): Promise<GetCorporateTripDetailResponse> {
  return apiRequest<GetCorporateTripDetailResponse>(
    `/api/v1/corporate/trips/${encodeURIComponent(referenceOrId.trim())}`,
    {
      method: "GET",
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function listCorporateStatements(
  params: ListCorporateStatementsParams = {},
  signal?: AbortSignal,
): Promise<ListCorporateStatementsResponse> {
  const searchParams = new URLSearchParams();
  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }
  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  const trimmedPeriod = params.period?.trim();
  if (trimmedPeriod && trimmedPeriod !== "all") {
    searchParams.set("period", trimmedPeriod);
  }
  const trimmedSearch = clampCorporateSearch(params.search);
  if (trimmedSearch) {
    searchParams.set("search", trimmedSearch);
  }

  return apiRequest<ListCorporateStatementsResponse>(
    appendCorporateQuery("/api/v1/corporate/statements", searchParams),
    {
      method: "GET",
      headers: buildCorporateHeaders(params.organizationId),
      signal,
    },
  );
}

export function getCorporateStatementDetail(
  statementId: string,
  options: CorporateRequestOptions = {},
): Promise<GetCorporateStatementDetailResponse> {
  return apiRequest<GetCorporateStatementDetailResponse>(
    `/api/v1/corporate/statements/${encodeURIComponent(statementId.trim())}`,
    {
      method: "GET",
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}
