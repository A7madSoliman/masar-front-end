import { normalizeClassId } from "@/features/booking";
import type {
  CorporateStatementDetailApiDto,
  CorporateStatementOrganizationApiDto,
  CorporateStatementSummaryApiDto,
  CorporateTripApiDto,
  CorporateTripDetailApiDto,
  GetCorporateOverviewResponse,
  GetCorporateStatementDetailResponse,
  ListCorporateStatementsResponse,
} from "@/lib/api/corporate";
import type { CorporateMemberApiDto } from "@/lib/api/corporate-members";
import type {
  CorporateMember,
  CorporateOverviewSummary,
  CorporatePagination,
  CorporateTrip,
  CorporateTripDetail,
  ExpenseStatement,
  ExpenseStatementSummary,
  Organization,
} from "./types";

function normalizeCurrency(currency: string | undefined): string {
  const trimmed = currency?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "USD";
}

export function adaptCorporateTrip(dto: CorporateTripApiDto): CorporateTrip {
  return {
    id: dto.id,
    organizationId: dto.organizationId,
    reference: dto.reference,
    requesterId: dto.requesterMemberId,
    requesterName: dto.requesterName,
    passengerName: dto.passengerName,
    passengerPhone: dto.passengerPhone,
    bookedForSomeoneElse: dto.bookedForSomeoneElse,
    from: dto.pickupLocation,
    to: dto.dropoffLocation,
    status: dto.status,
    paymentStatus: dto.paymentStatus,
    scheduledAt: dto.scheduledAt,
    bookedAt: dto.bookedAt,
    service: dto.service,
    timing: dto.timing,
    hours: dto.hours,
    vehicleClassId: normalizeClassId(dto.vehicleClassSlug),
    vehicleClassName: dto.vehicleClassName,
    vehicleModel: dto.vehicleModel,
    receiptReference: dto.receiptReference,
    fareCents: dto.fareCents,
    currency: normalizeCurrency(dto.currency),
    isAirportPickup: dto.isAirportPickup,
    flightNumber: dto.flightNumber,
  };
}

export function adaptCorporateTripDetail(
  dto: CorporateTripDetailApiDto,
): CorporateTripDetail {
  const base = adaptCorporateTrip(dto);
  return {
    ...base,
    receiptReference:
      base.receiptReference ?? dto.receipt?.receiptReference ?? null,
    contactName: dto.contactName,
    contactEmail: dto.contactEmail,
    contactPhone: dto.contactPhone,
    receipt: dto.receipt
      ? {
          id: dto.receipt.id,
          receiptReference: dto.receipt.receiptReference,
          amountCents: dto.receipt.amountCents,
          currency: normalizeCurrency(dto.receipt.currency),
          issuedAt: dto.receipt.issuedAt,
        }
      : null,
  };
}

export interface AdaptedCorporateOverview {
  organization: { id: string; name: string };
  month: string;
  summary: CorporateOverviewSummary;
  recentTrips: CorporateTrip[];
}

export function adaptCorporateOverviewResponse(
  response: GetCorporateOverviewResponse,
): AdaptedCorporateOverview {
  const summary: CorporateOverviewSummary = {
    totalTrips: response.summary.totalTrips,
    activeTrips: response.summary.activeTrips,
    completedTrips: response.summary.completedTrips,
    cancelledTrips: response.summary.cancelledTrips,
    ...(response.summary.monthlyPaidSpendCents !== undefined
      ? {
          monthlyPaidSpendCents: response.summary.monthlyPaidSpendCents,
          currency: normalizeCurrency(response.summary.currency),
        }
      : {}),
  };

  return {
    organization: {
      id: response.organization.id,
      name: response.organization.name,
    },
    month: response.month,
    summary,
    recentTrips: response.recentTrips.map(adaptCorporateTrip),
  };
}

export function adaptStatementOrganization(
  dto: CorporateStatementOrganizationApiDto,
): Organization {
  return {
    id: dto.id,
    name: dto.name,
    taxId: dto.taxId,
  };
}

export function adaptExpenseStatementSummary(
  dto: CorporateStatementSummaryApiDto,
): ExpenseStatementSummary {
  return {
    id: dto.id,
    month: dto.month,
    organizationId: dto.organizationId,
    periodStart: dto.periodStart,
    periodEnd: dto.periodEnd,
    issuedAt: dto.issuedAt,
    cycle: dto.cycle,
    paymentStatus: dto.paymentStatus,
    currency: normalizeCurrency(dto.currency),
    tripCount: dto.tripCount,
    completedCount: dto.completedCount,
    cancelledCount: dto.cancelledCount,
    totalPaidCents: dto.totalPaidCents,
    cancelledFareCents: dto.cancelledFareCents,
  };
}

export function adaptExpenseStatementDetail(
  dto: CorporateStatementDetailApiDto,
): ExpenseStatement {
  return {
    ...adaptExpenseStatementSummary(dto),
    trips: dto.trips.map(adaptCorporateTrip),
  };
}

export interface AdaptedCorporateStatementsList {
  organization: Organization;
  latestStatement: ExpenseStatementSummary | null;
  availablePeriods: string[];
  statements: ExpenseStatementSummary[];
  pagination: CorporatePagination;
}

export function adaptCorporateStatementsListResponse(
  response: ListCorporateStatementsResponse,
): AdaptedCorporateStatementsList {
  return {
    organization: adaptStatementOrganization(response.organization),
    latestStatement: response.latestStatement
      ? adaptExpenseStatementSummary(response.latestStatement)
      : null,
    availablePeriods: response.availablePeriods,
    statements: response.statements.map(adaptExpenseStatementSummary),
    pagination: response.pagination,
  };
}

export function adaptCorporateStatementDetailResponse(
  response: GetCorporateStatementDetailResponse,
): { organization: Organization; statement: ExpenseStatement } {
  return {
    organization: adaptStatementOrganization(response.organization),
    statement: adaptExpenseStatementDetail(response.statement),
  };
}

export function adaptCorporateMember(
  dto: CorporateMemberApiDto,
): CorporateMember {
  return {
    id: dto.id,
    organizationId: dto.organizationId,
    userId: dto.userId,
    name: dto.name,
    displayName: dto.displayName,
    email: dto.email,
    role: dto.role,
    status: dto.status,
    tripCount: dto.tripCount,
    isLastActiveAdmin: dto.isLastActiveAdmin,
    invitedAt: dto.invitedAt,
    joinedAt: dto.joinedAt,
    createdAt: dto.createdAt,
  };
}
