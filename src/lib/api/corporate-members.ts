import type { AppLocale } from "@/lib/i18n/routing";
import type { ActiveOrganizationMembership, CorporateRole } from "./auth";
import { apiRequest } from "./client";
import {
  appendCorporateQuery,
  buildCorporateHeaders,
  clampCorporateSearch,
} from "./corporate";
import type {
  CorporatePaginationApiDto,
  CorporateRequestOptions,
} from "./corporate";

export type CorporateMemberStatusApi = "active" | "pending" | "disabled";

export type CorporateMemberStatusFilterApi = "all" | CorporateMemberStatusApi;

export interface CorporateMemberSummaryApiDto {
  total: number;
  active: number;
  pending: number;
  disabled: number;
  activeAdmins: number;
}

export interface CorporateMemberApiDto {
  id: string;
  organizationId: string;
  userId: string | null;
  name: string;
  displayName: string | null;
  email: string;
  role: CorporateRole;
  status: CorporateMemberStatusApi;
  tripCount: number;
  isLastActiveAdmin: boolean;
  invitedAt: string | null;
  joinedAt: string | null;
  createdAt: string;
}

export interface ListCorporateMembersParams {
  page?: number;
  limit?: number;
  status?: CorporateMemberStatusFilterApi;
  search?: string;
  organizationId?: string;
}

export interface ListCorporateMembersResponse {
  summary: CorporateMemberSummaryApiDto;
  members: CorporateMemberApiDto[];
  pagination: CorporatePaginationApiDto;
}

export interface InviteCorporateMemberPayload {
  email: string;
  role: CorporateRole;
  fullName?: string;
  locale?: AppLocale;
}

export interface CorporateMemberMutationResponse {
  member: CorporateMemberApiDto;
  summary: CorporateMemberSummaryApiDto;
}

export interface ResendCorporateInviteResponse {
  member: CorporateMemberApiDto;
  expiresAt: string;
}

export interface CancelCorporateInviteResponse {
  cancelledMemberId: string;
  summary: CorporateMemberSummaryApiDto;
}

export interface AcceptCorporateInvitePayload {
  token: string;
}

export interface AcceptCorporateInviteResponse {
  membership: ActiveOrganizationMembership;
}

export function listCorporateMembers(
  params: ListCorporateMembersParams = {},
  signal?: AbortSignal,
): Promise<ListCorporateMembersResponse> {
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
  const trimmedSearch = clampCorporateSearch(params.search);
  if (trimmedSearch) {
    searchParams.set("search", trimmedSearch);
  }

  return apiRequest<ListCorporateMembersResponse>(
    appendCorporateQuery("/api/v1/corporate/members", searchParams),
    {
      method: "GET",
      headers: buildCorporateHeaders(params.organizationId),
      signal,
    },
  );
}

export function inviteCorporateMember(
  payload: InviteCorporateMemberPayload,
  options: CorporateRequestOptions = {},
): Promise<CorporateMemberMutationResponse> {
  const trimmedName = payload.fullName?.trim();
  const body = {
    email: payload.email.trim().toLowerCase(),
    role: payload.role,
    ...(trimmedName ? { fullName: trimmedName } : {}),
    ...(payload.locale ? { locale: payload.locale } : {}),
  };

  return apiRequest<CorporateMemberMutationResponse>(
    "/api/v1/corporate/members/invite",
    {
      method: "POST",
      body,
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function resendCorporateMemberInvite(
  memberId: string,
  options: CorporateRequestOptions = {},
): Promise<ResendCorporateInviteResponse> {
  return apiRequest<ResendCorporateInviteResponse>(
    `/api/v1/corporate/members/${encodeURIComponent(memberId.trim())}/resend-invite`,
    {
      method: "POST",
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function cancelCorporateMemberInvite(
  memberId: string,
  options: CorporateRequestOptions = {},
): Promise<CancelCorporateInviteResponse> {
  return apiRequest<CancelCorporateInviteResponse>(
    `/api/v1/corporate/members/${encodeURIComponent(memberId.trim())}/cancel-invite`,
    {
      method: "POST",
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function changeCorporateMemberRole(
  memberId: string,
  role: CorporateRole,
  options: CorporateRequestOptions = {},
): Promise<CorporateMemberMutationResponse> {
  return apiRequest<CorporateMemberMutationResponse>(
    `/api/v1/corporate/members/${encodeURIComponent(memberId.trim())}/role`,
    {
      method: "PATCH",
      body: { role },
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function disableCorporateMember(
  memberId: string,
  options: CorporateRequestOptions = {},
): Promise<CorporateMemberMutationResponse> {
  return apiRequest<CorporateMemberMutationResponse>(
    `/api/v1/corporate/members/${encodeURIComponent(memberId.trim())}/disable`,
    {
      method: "POST",
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function reactivateCorporateMember(
  memberId: string,
  options: CorporateRequestOptions = {},
): Promise<CorporateMemberMutationResponse> {
  return apiRequest<CorporateMemberMutationResponse>(
    `/api/v1/corporate/members/${encodeURIComponent(memberId.trim())}/reactivate`,
    {
      method: "POST",
      headers: buildCorporateHeaders(options.organizationId),
      signal: options.signal,
    },
  );
}

export function acceptCorporateInvitation(
  payload: AcceptCorporateInvitePayload,
  signal?: AbortSignal,
): Promise<AcceptCorporateInviteResponse> {
  return apiRequest<AcceptCorporateInviteResponse>(
    "/api/v1/corporate/invitations/accept",
    {
      method: "POST",
      body: { token: payload.token.trim() },
      signal,
    },
  );
}
