import type { ActiveOrganizationMembership } from "@/lib/api/auth";
import type {
  CorporateStatementDetailApiDto,
  CorporateStatementSummaryApiDto,
  CorporateTripApiDto,
  CorporateTripDetailApiDto,
} from "@/lib/api/corporate";
import type {
  CorporateMemberApiDto,
  CorporateMemberSummaryApiDto,
} from "@/lib/api/corporate-members";

export const TEST_ORG_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
export const TEST_ORG_SECONDARY_ID = "22222222-2222-4222-8222-222222222222";
export const TEST_MEMBER_ADMIN_ID = "33333333-3333-4333-8333-333333333333";
export const TEST_MEMBER_OPS_ID = "44444444-4444-4444-8444-444444444444";
export const TEST_MEMBER_EMPLOYEE_ID = "55555555-5555-4555-8555-555555555555";
export const TEST_MEMBER_PENDING_ID = "66666666-6666-4666-8666-666666666666";
export const TEST_MEMBER_DISABLED_ID = "77777777-7777-4777-8777-777777777777";
export const TEST_TRIP_ID = "88888888-8888-4888-8888-888888888888";
export const TEST_USER_ID = "99999999-9999-4999-8999-999999999999";

export function buildMembership(
  overrides: Partial<ActiveOrganizationMembership> = {},
): ActiveOrganizationMembership {
  return {
    memberId: TEST_MEMBER_ADMIN_ID,
    organizationId: TEST_ORG_ADMIN_ID,
    organizationName: "Nukhba Executive Group",
    role: "admin",
    status: "active",
    joinedAt: "2026-11-01T09:00:00.000Z",
    ...overrides,
  };
}

export function buildMemberDto(
  overrides: Partial<CorporateMemberApiDto> = {},
): CorporateMemberApiDto {
  return {
    id: TEST_MEMBER_ADMIN_ID,
    organizationId: TEST_ORG_ADMIN_ID,
    userId: TEST_USER_ID,
    name: "Layla Mansour",
    displayName: "Layla Mansour",
    email: "layla.mansour@nukhba.example",
    role: "admin",
    status: "active",
    tripCount: 3,
    isLastActiveAdmin: false,
    invitedAt: null,
    joinedAt: "2026-11-01T09:00:00.000Z",
    createdAt: "2026-11-01T09:00:00.000Z",
    ...overrides,
  };
}

export function buildMemberSummaryDto(
  overrides: Partial<CorporateMemberSummaryApiDto> = {},
): CorporateMemberSummaryApiDto {
  return {
    total: 5,
    active: 3,
    pending: 1,
    disabled: 1,
    activeAdmins: 2,
    ...overrides,
  };
}

export function buildTripDto(
  overrides: Partial<CorporateTripApiDto> = {},
): CorporateTripApiDto {
  return {
    id: TEST_TRIP_ID,
    organizationId: TEST_ORG_ADMIN_ID,
    reference: "MSR-20261218-0007",
    receiptReference: "RCP-202612-0007",
    requesterMemberId: TEST_MEMBER_EMPLOYEE_ID,
    requesterName: "Omar Farouk",
    passengerName: "Jean-Marc Dubois",
    passengerPhone: null,
    bookedForSomeoneElse: true,
    status: "booked",
    paymentStatus: "paid",
    service: "pointToPoint",
    timing: "scheduled",
    pickupLocation: "Downtown Cairo",
    dropoffLocation: "Cairo International Airport",
    hours: null,
    scheduledAt: "2026-12-18T06:00:00.000Z",
    bookedAt: "2026-12-18T05:40:00.000Z",
    vehicleClassSlug: "executive-sedan",
    vehicleClassName: "Executive Sedan",
    vehicleModel: "Mercedes-Benz E-Class",
    pricingKind: "customQuote",
    packageId: null,
    fareCents: 15000,
    currency: "USD",
    isAirportPickup: false,
    flightNumber: null,
    ...overrides,
  };
}

export function buildTripDetailDto(
  overrides: Partial<CorporateTripDetailApiDto> = {},
): CorporateTripDetailApiDto {
  return {
    ...buildTripDto(),
    contactName: "Omar Farouk",
    contactEmail: "omar.farouk@nukhba.example",
    contactPhone: "+201001112200",
    receipt: {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      receiptReference: "RCP-202612-0007",
      amountCents: 15000,
      currency: "USD",
      issuedAt: "2026-12-18T05:40:00.000Z",
    },
    ...overrides,
  };
}

export function buildStatementSummaryDto(
  overrides: Partial<CorporateStatementSummaryApiDto> = {},
): CorporateStatementSummaryApiDto {
  return {
    id: "STM-2026-12",
    month: "2026-12",
    organizationId: TEST_ORG_ADMIN_ID,
    periodStart: "2026-12-01T00:00:00.000Z",
    periodEnd: "2026-12-31T23:59:59.999Z",
    issuedAt: "2026-12-01T00:00:00.000Z",
    cycle: "current",
    paymentStatus: "paid",
    currency: "USD",
    tripCount: 10,
    completedCount: 5,
    cancelledCount: 1,
    totalPaidCents: 205000,
    cancelledFareCents: 12000,
    ...overrides,
  };
}

export function buildStatementDetailDto(
  overrides: Partial<CorporateStatementDetailApiDto> = {},
): CorporateStatementDetailApiDto {
  return {
    ...buildStatementSummaryDto(),
    trips: [buildTripDto()],
    ...overrides,
  };
}
