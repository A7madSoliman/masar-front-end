import { describe, expect, it } from "vitest";
import type {
  CorporateStatementDetailApiDto,
  CorporateTripApiDto,
  CorporateTripDetailApiDto,
  GetCorporateOverviewResponse,
} from "@/lib/api/corporate";
import type { CorporateMemberApiDto } from "@/lib/api/corporate-members";
import {
  adaptCorporateMember,
  adaptCorporateOverviewResponse,
  adaptCorporateStatementDetailResponse,
  adaptCorporateStatementsListResponse,
  adaptCorporateTrip,
  adaptCorporateTripDetail,
} from "./corporate-api-adapter";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";
const TRIP_ID = "33333333-3333-4333-8333-333333333333";

function makeTripDto(
  overrides: Partial<CorporateTripApiDto> = {},
): CorporateTripApiDto {
  return {
    id: TRIP_ID,
    organizationId: ORG_ID,
    reference: "MSR-20261218-0007",
    receiptReference: "RCP-202612-0007",
    requesterMemberId: MEMBER_ID,
    requesterName: "Omar Farouk",
    passengerName: "Jean-Marc Dubois",
    passengerPhone: "+201001112233",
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
    currency: "USD ",
    isAirportPickup: false,
    flightNumber: null,
    ...overrides,
  };
}

describe("corporate-api-adapter", () => {
  it("adapts CorporateTripApiDto including bookedForSomeoneElse, cents, nullable dropoff/receipt, and unknown slug fallback", () => {
    const trip = adaptCorporateTrip(
      makeTripDto({
        dropoffLocation: null,
        receiptReference: null,
        hours: 4,
        service: "hourly",
        vehicleClassSlug: "unknown-class",
      }),
    );

    expect(trip).toMatchObject({
      id: TRIP_ID,
      organizationId: ORG_ID,
      reference: "MSR-20261218-0007",
      requesterId: MEMBER_ID,
      requesterName: "Omar Farouk",
      passengerName: "Jean-Marc Dubois",
      bookedForSomeoneElse: true,
      from: "Downtown Cairo",
      to: null,
      hours: 4,
      service: "hourly",
      receiptReference: null,
      vehicleClassId: "executive-sedan",
      vehicleClassName: "Executive Sedan",
      fareCents: 15000,
      currency: "USD",
    });
  });

  it("adapts CorporateTripDetailApiDto and falls back receiptReference from nested receipt", () => {
    const detailDto: CorporateTripDetailApiDto = {
      ...makeTripDto({ receiptReference: null }),
      contactName: "Omar Farouk",
      contactEmail: "omar@nukhba.example",
      contactPhone: "+201001112200",
      receipt: {
        id: "44444444-4444-4444-8444-444444444444",
        receiptReference: "RCP-202612-0007",
        amountCents: 15000,
        currency: "USD",
        issuedAt: "2026-12-18T05:40:00.000Z",
      },
    };

    const detail = adaptCorporateTripDetail(detailDto);
    expect(detail.receiptReference).toBe("RCP-202612-0007");
    expect(detail.receipt?.amountCents).toBe(15000);
    expect(detail.contactEmail).toBe("omar@nukhba.example");
  });

  it("preserves admin monthlyPaidSpendCents and omits spend fields for employees on overview", () => {
    const adminOverview: GetCorporateOverviewResponse = {
      organization: { id: ORG_ID, name: "Nukhba Executive Group" },
      membership: {
        id: MEMBER_ID,
        organizationId: ORG_ID,
        role: "admin",
        status: "active",
        name: "Layla Mansour",
        email: "layla@nukhba.example",
        joinedAt: "2026-11-01T00:00:00.000Z",
      },
      month: "2026-12",
      summary: {
        totalTrips: 10,
        activeTrips: 4,
        completedTrips: 5,
        cancelledTrips: 1,
        monthlyPaidSpendCents: 205000,
        currency: "USD",
      },
      recentTrips: [makeTripDto()],
    };

    const adaptedAdmin = adaptCorporateOverviewResponse(adminOverview);
    expect(adaptedAdmin.summary.monthlyPaidSpendCents).toBe(205000);
    expect(adaptedAdmin.summary.currency).toBe("USD");
    expect(adaptedAdmin.recentTrips).toHaveLength(1);

    const employeeOverview: GetCorporateOverviewResponse = {
      ...adminOverview,
      membership: { ...adminOverview.membership, role: "employee" },
      summary: {
        totalTrips: 3,
        activeTrips: 1,
        completedTrips: 2,
        cancelledTrips: 0,
      },
    };
    const adaptedEmployee = adaptCorporateOverviewResponse(employeeOverview);
    expect(adaptedEmployee.summary.monthlyPaidSpendCents).toBeUndefined();
    expect("monthlyPaidSpendCents" in adaptedEmployee.summary).toBe(false);
  });

  it("adapts statement list summaries and statement detail including cancelledFareCents and nullable taxId", () => {
    const summaryDto = {
      id: "STM-2026-12" as const,
      month: "2026-12",
      organizationId: ORG_ID,
      periodStart: "2026-12-01T00:00:00.000Z",
      periodEnd: "2026-12-31T23:59:59.999Z",
      issuedAt: "2026-12-01T00:00:00.000Z",
      cycle: "current" as const,
      paymentStatus: "paid" as const,
      currency: "USD",
      tripCount: 10,
      completedCount: 5,
      cancelledCount: 1,
      totalPaidCents: 205000,
      cancelledFareCents: 12000,
    };

    const list = adaptCorporateStatementsListResponse({
      organization: { id: ORG_ID, name: "Nukhba", taxId: null },
      latestStatement: summaryDto,
      availablePeriods: ["2026-12"],
      statements: [summaryDto],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    expect(list.organization.taxId).toBeNull();
    expect(list.latestStatement?.cancelledFareCents).toBe(12000);
    expect(list.statements[0]?.totalPaidCents).toBe(205000);

    const detailDto: CorporateStatementDetailApiDto = {
      ...summaryDto,
      trips: [makeTripDto()],
    };
    const detail = adaptCorporateStatementDetailResponse({
      organization: { id: ORG_ID, name: "Nukhba", taxId: "123-456-789" },
      statement: detailDto,
    });
    expect(detail.organization.taxId).toBe("123-456-789");
    expect(detail.statement.trips).toHaveLength(1);
    expect(detail.statement.cancelledFareCents).toBe(12000);
  });

  it("adapts CorporateMemberApiDto preserving authoritative tripCount and isLastActiveAdmin", () => {
    const memberDto: CorporateMemberApiDto = {
      id: MEMBER_ID,
      organizationId: ORG_ID,
      userId: "55555555-5555-4555-8555-555555555555",
      name: "Layla Mansour",
      displayName: "Layla Mansour",
      email: "layla@nukhba.example",
      role: "admin",
      status: "active",
      tripCount: 7,
      isLastActiveAdmin: true,
      invitedAt: null,
      joinedAt: "2026-11-01T00:00:00.000Z",
      createdAt: "2026-11-01T00:00:00.000Z",
    };

    expect(adaptCorporateMember(memberDto)).toEqual(memberDto);
  });
});
