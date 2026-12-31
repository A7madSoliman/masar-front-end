import type { Page, Route } from "@playwright/test";
import type {
  ActiveOrganizationMembership,
  AuthUser,
} from "../../src/lib/api/auth";
import type {
  CorporateStatementSummaryApiDto,
  CorporateTripApiDto,
  CorporateTripDetailApiDto,
} from "../../src/lib/api/corporate";
import type {
  CorporateMemberApiDto,
  CorporateMemberSummaryApiDto,
} from "../../src/lib/api/corporate-members";
import { installAuthApiMock } from "./auth-mock";

export const E2E_ORG_PRIMARY_ID = "11111111-1111-4111-8111-111111111111";
export const E2E_ORG_SECONDARY_ID = "22222222-2222-4222-8222-222222222222";

export const E2E_USER_ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
export const E2E_USER_EMPLOYEE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
export const E2E_USER_MULTI_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
export const E2E_USER_NO_ORG_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";

export const E2E_MEMBER_ADMIN_ID = "33333333-3333-4333-8333-333333333301";
export const E2E_MEMBER_OPS_ID = "33333333-3333-4333-8333-333333333302";
export const E2E_MEMBER_EMPLOYEE_ID = "33333333-3333-4333-8333-333333333303";
export const E2E_MEMBER_SALES_ID = "33333333-3333-4333-8333-333333333304";
export const E2E_MEMBER_PENDING_ID = "33333333-3333-4333-8333-333333333305";
export const E2E_MEMBER_DISABLED_ID = "33333333-3333-4333-8333-333333333306";
export const E2E_MEMBER_SECONDARY_EMP_ID =
  "33333333-3333-4333-8333-333333333307";

export const E2E_VALID_INVITE_TOKEN = "a".repeat(64);

const PRIMARY_ADMIN_MEMBERSHIP: ActiveOrganizationMembership = {
  memberId: E2E_MEMBER_ADMIN_ID,
  organizationId: E2E_ORG_PRIMARY_ID,
  organizationName: "Nukhba Executive Group",
  role: "admin",
  status: "active",
  joinedAt: "2026-11-01T09:00:00.000Z",
};

const PRIMARY_EMPLOYEE_MEMBERSHIP: ActiveOrganizationMembership = {
  memberId: E2E_MEMBER_EMPLOYEE_ID,
  organizationId: E2E_ORG_PRIMARY_ID,
  organizationName: "Nukhba Executive Group",
  role: "employee",
  status: "active",
  joinedAt: "2026-11-03T09:00:00.000Z",
};

const SECONDARY_EMPLOYEE_MEMBERSHIP: ActiveOrganizationMembership = {
  memberId: E2E_MEMBER_SECONDARY_EMP_ID,
  organizationId: E2E_ORG_SECONDARY_ID,
  organizationName: "Cairo Meridian Holdings",
  role: "employee",
  status: "active",
  joinedAt: "2026-11-12T09:00:00.000Z",
};

export const E2E_ADMIN_USER: AuthUser = {
  id: E2E_USER_ADMIN_ID,
  email: "layla.mansour@nukhba.example",
  fullName: "Layla Mansour",
  phone: "+201001112201",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [PRIMARY_ADMIN_MEMBERSHIP],
};

export const E2E_EMPLOYEE_USER: AuthUser = {
  id: E2E_USER_EMPLOYEE_ID,
  email: "omar.farouk@nukhba.example",
  fullName: "Omar Farouk",
  phone: "+201001112203",
  emailVerified: true,
  emailVerifiedAt: "2026-11-03T09:00:00.000Z",
  createdAt: "2026-11-03T09:00:00.000Z",
  memberships: [PRIMARY_EMPLOYEE_MEMBERSHIP],
};

export const E2E_MULTI_ORG_USER: AuthUser = {
  id: E2E_USER_MULTI_ID,
  email: "layla.mansour@nukhba.example",
  fullName: "Layla Mansour",
  phone: "+201001112201",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [PRIMARY_ADMIN_MEMBERSHIP, SECONDARY_EMPLOYEE_MEMBERSHIP],
};

export const E2E_NO_ORG_USER: AuthUser = {
  id: E2E_USER_NO_ORG_ID,
  email: "salma.elsayed@nukhba.example",
  fullName: "Salma El-Sayed",
  phone: "+201001112205",
  emailVerified: true,
  emailVerifiedAt: "2026-12-01T09:00:00.000Z",
  createdAt: "2026-12-01T09:00:00.000Z",
  memberships: [],
};

interface MockTripEntry {
  trip: CorporateTripApiDto;
  contactEmail: string;
  contactPhone: string;
}

function makeTrip(
  num: number,
  partial: Partial<CorporateTripApiDto> & {
    reference: string;
    receiptReference: string | null;
    requesterMemberId: string;
    requesterName: string;
    passengerName: string;
    bookedForSomeoneElse: boolean;
    pickupLocation: string;
    dropoffLocation: string | null;
    status: CorporateTripApiDto["status"];
    fareCents: number;
    bookedAt: string;
    scheduledAt: string;
  },
): MockTripEntry {
  const padded = String(num).padStart(12, "0");
  return {
    trip: {
      id: `44444444-4444-4444-8444-${padded}`,
      organizationId: E2E_ORG_PRIMARY_ID,
      passengerPhone: null,
      paymentStatus: "paid",
      service: "pointToPoint",
      timing: "scheduled",
      hours: null,
      vehicleClassSlug: "executive-sedan",
      vehicleClassName: "Executive Sedan",
      vehicleModel: "Mercedes-Benz E-Class",
      pricingKind: "customQuote",
      packageId: null,
      currency: "USD",
      isAirportPickup: false,
      flightNumber: null,
      ...partial,
    },
    contactEmail: `${partial.requesterName.toLowerCase().replace(/\s+/g, ".")}@nukhba.example`,
    contactPhone: "+201001112200",
  };
}

function createPrimaryOrgTrips(): MockTripEntry[] {
  return [
    makeTrip(1, {
      reference: "MSR-20261202-0001",
      receiptReference: "RCP-202612-0001",
      requesterMemberId: E2E_MEMBER_EMPLOYEE_ID,
      requesterName: "Omar Farouk",
      passengerName: "Omar Farouk",
      bookedForSomeoneElse: false,
      pickupLocation: "Cairo International Airport",
      dropoffLocation: "Four Seasons Nile Plaza",
      status: "completed",
      fareCents: 18000,
      bookedAt: "2026-12-02T09:30:00.000Z",
      scheduledAt: "2026-12-02T11:00:00.000Z",
      isAirportPickup: true,
    }),
    makeTrip(2, {
      reference: "MSR-20261205-0002",
      receiptReference: "RCP-202612-0002",
      requesterMemberId: E2E_MEMBER_EMPLOYEE_ID,
      requesterName: "Omar Farouk",
      passengerName: "Nadia Rashed",
      bookedForSomeoneElse: true,
      pickupLocation: "MASAR New Cairo HQ",
      dropoffLocation: "Giza Pyramids Plateau",
      status: "completed",
      service: "hourly",
      hours: 4,
      vehicleClassSlug: "luxury-sedan",
      vehicleClassName: "First-Class Sedan",
      vehicleModel: "Mercedes-Benz S-Class",
      fareCents: 24000,
      bookedAt: "2026-12-05T13:15:00.000Z",
      scheduledAt: "2026-12-06T07:30:00.000Z",
    }),
    makeTrip(3, {
      reference: "MSR-20261208-0003",
      receiptReference: "RCP-202612-0003",
      requesterMemberId: E2E_MEMBER_OPS_ID,
      requesterName: "Hana Youssef",
      passengerName: "Hana Youssef",
      bookedForSomeoneElse: false,
      pickupLocation: "Maadi",
      dropoffLocation: "Smart Village",
      status: "cancelled",
      vehicleModel: null,
      fareCents: 12000,
      bookedAt: "2026-12-08T07:45:00.000Z",
      scheduledAt: "2026-12-08T08:15:00.000Z",
    }),
    makeTrip(4, {
      reference: "MSR-20261209-0004",
      receiptReference: "RCP-202612-0004",
      requesterMemberId: E2E_MEMBER_ADMIN_ID,
      requesterName: "Layla Mansour",
      passengerName: "Hana Youssef",
      bookedForSomeoneElse: true,
      pickupLocation: "MASAR New Cairo HQ",
      dropoffLocation: "Bibliotheca Alexandrina",
      status: "completed",
      vehicleClassSlug: "executive-suv",
      vehicleClassName: "Executive SUV & MPV",
      vehicleModel: "Mercedes-Benz V-Class",
      fareCents: 23000,
      bookedAt: "2026-12-09T10:00:00.000Z",
      scheduledAt: "2026-12-10T06:00:00.000Z",
    }),
    makeTrip(5, {
      reference: "MSR-20261211-0005",
      receiptReference: "RCP-202612-0005",
      requesterMemberId: E2E_MEMBER_OPS_ID,
      requesterName: "Hana Youssef",
      passengerName: "Nadia Rashed",
      bookedForSomeoneElse: true,
      pickupLocation: "Zamalek",
      dropoffLocation: "MASAR New Cairo HQ",
      status: "completed",
      vehicleModel: null,
      fareCents: 19500,
      bookedAt: "2026-12-11T16:20:00.000Z",
      scheduledAt: "2026-12-12T05:30:00.000Z",
    }),
    makeTrip(6, {
      reference: "MSR-20261214-0006",
      receiptReference: "RCP-202612-0006",
      requesterMemberId: E2E_MEMBER_SALES_ID,
      requesterName: "Karim Haddad",
      passengerName: "Karim Haddad",
      bookedForSomeoneElse: false,
      pickupLocation: "Cairo International Airport",
      dropoffLocation: "Downtown Cairo",
      status: "completed",
      vehicleClassSlug: "luxury-sedan",
      vehicleClassName: "First-Class Sedan",
      vehicleModel: "BMW 7 Series",
      fareCents: 16500,
      bookedAt: "2026-12-14T11:05:00.000Z",
      scheduledAt: "2026-12-14T12:00:00.000Z",
    }),
    makeTrip(7, {
      reference: "MSR-20261218-0007",
      receiptReference: "RCP-202612-0007",
      requesterMemberId: E2E_MEMBER_EMPLOYEE_ID,
      requesterName: "Omar Farouk",
      passengerName: "Jean-Marc Dubois",
      bookedForSomeoneElse: true,
      pickupLocation: "Downtown Cairo",
      dropoffLocation: "Cairo International Airport",
      status: "booked",
      fareCents: 15000,
      bookedAt: "2026-12-18T05:40:00.000Z",
      scheduledAt: "2026-12-18T06:00:00.000Z",
    }),
    makeTrip(8, {
      reference: "MSR-20261220-0008",
      receiptReference: "RCP-202612-0008",
      requesterMemberId: E2E_MEMBER_ADMIN_ID,
      requesterName: "Layla Mansour",
      passengerName: "Layla Mansour",
      bookedForSomeoneElse: false,
      pickupLocation: "Heliopolis",
      dropoffLocation: "Alexandria Corniche",
      status: "inProgress",
      vehicleClassSlug: "luxury-sedan",
      vehicleClassName: "First-Class Sedan",
      vehicleModel: "Mercedes-Benz S-Class",
      fareCents: 28500,
      bookedAt: "2026-12-20T08:10:00.000Z",
      scheduledAt: "2026-12-20T08:30:00.000Z",
    }),
    makeTrip(9, {
      reference: "MSR-20261221-0009",
      receiptReference: "RCP-202612-0009",
      requesterMemberId: E2E_MEMBER_ADMIN_ID,
      requesterName: "Layla Mansour",
      passengerName: "Sheikh Faisal Al-Naimi",
      bookedForSomeoneElse: true,
      pickupLocation: "Nile Ritz-Carlton",
      dropoffLocation: "Cairo International Airport",
      status: "booked",
      vehicleClassSlug: "executive-suv",
      vehicleClassName: "Executive SUV & MPV",
      vehicleModel: "Mercedes-Benz V-Class",
      fareCents: 21000,
      bookedAt: "2026-12-21T14:50:00.000Z",
      scheduledAt: "2026-12-21T16:00:00.000Z",
    }),
    makeTrip(10, {
      reference: "MSR-20261222-0010",
      receiptReference: "RCP-202612-0010",
      requesterMemberId: E2E_MEMBER_SALES_ID,
      requesterName: "Karim Haddad",
      passengerName: "Jean-Marc Dubois",
      bookedForSomeoneElse: true,
      pickupLocation: "Giza",
      dropoffLocation: "North Coast",
      status: "inProgress",
      service: "hourly",
      hours: 6,
      vehicleClassSlug: "executive-suv",
      vehicleClassName: "Executive SUV & MPV",
      vehicleModel: null,
      fareCents: 27500,
      bookedAt: "2026-12-22T06:25:00.000Z",
      scheduledAt: "2026-12-22T06:45:00.000Z",
    }),
    makeTrip(11, {
      reference: "MSR-20261125-0011",
      receiptReference: "RCP-202611-0011",
      requesterMemberId: E2E_MEMBER_EMPLOYEE_ID,
      requesterName: "Omar Farouk",
      passengerName: "Omar Farouk",
      bookedForSomeoneElse: false,
      pickupLocation: "Cairo International Airport",
      dropoffLocation: "Heliopolis",
      status: "completed",
      vehicleModel: "BMW 5 Series",
      fareCents: 14000,
      bookedAt: "2026-11-25T19:00:00.000Z",
      scheduledAt: "2026-11-25T20:00:00.000Z",
    }),
  ];
}

function createSecondaryOrgTrips(): MockTripEntry[] {
  return [
    makeTrip(101, {
      organizationId: E2E_ORG_SECONDARY_ID,
      reference: "MSR-20261219-0101",
      receiptReference: "RCP-202612-0101",
      requesterMemberId: E2E_MEMBER_SECONDARY_EMP_ID,
      requesterName: "Layla Mansour",
      passengerName: "Layla Mansour",
      bookedForSomeoneElse: false,
      pickupLocation: "Garden City",
      dropoffLocation: null,
      status: "booked",
      service: "hourly",
      hours: 3,
      fareCents: 19000,
      bookedAt: "2026-12-19T10:00:00.000Z",
      scheduledAt: "2026-12-19T12:00:00.000Z",
    }),
  ];
}

function createInitialMembers(): CorporateMemberApiDto[] {
  return [
    {
      id: E2E_MEMBER_ADMIN_ID,
      organizationId: E2E_ORG_PRIMARY_ID,
      userId: E2E_USER_ADMIN_ID,
      name: "Layla Mansour",
      displayName: "Layla Mansour",
      email: "layla.mansour@nukhba.example",
      role: "admin",
      status: "active",
      tripCount: 3,
      isLastActiveAdmin: false,
      invitedAt: null,
      joinedAt: "2026-11-01T09:00:00.000Z",
      createdAt: "2026-11-06T09:00:00.000Z",
    },
    {
      id: E2E_MEMBER_OPS_ID,
      organizationId: E2E_ORG_PRIMARY_ID,
      userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02",
      name: "Hana Youssef",
      displayName: "Hana Youssef",
      email: "hana.youssef@nukhba.example",
      role: "admin",
      status: "active",
      tripCount: 2,
      isLastActiveAdmin: false,
      invitedAt: null,
      joinedAt: "2026-11-02T09:00:00.000Z",
      createdAt: "2026-11-05T09:00:00.000Z",
    },
    {
      id: E2E_MEMBER_EMPLOYEE_ID,
      organizationId: E2E_ORG_PRIMARY_ID,
      userId: E2E_USER_EMPLOYEE_ID,
      name: "Omar Farouk",
      displayName: "Omar Farouk",
      email: "omar.farouk@nukhba.example",
      role: "employee",
      status: "active",
      tripCount: 4,
      isLastActiveAdmin: false,
      invitedAt: null,
      joinedAt: "2026-11-03T09:00:00.000Z",
      createdAt: "2026-11-04T09:00:00.000Z",
    },
    {
      id: E2E_MEMBER_SALES_ID,
      organizationId: E2E_ORG_PRIMARY_ID,
      userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04",
      name: "Karim Haddad",
      displayName: "Karim Haddad",
      email: "karim.haddad@nukhba.example",
      role: "employee",
      status: "active",
      tripCount: 2,
      isLastActiveAdmin: false,
      invitedAt: null,
      joinedAt: "2026-11-04T09:00:00.000Z",
      createdAt: "2026-11-03T09:00:00.000Z",
    },
    {
      id: E2E_MEMBER_PENDING_ID,
      organizationId: E2E_ORG_PRIMARY_ID,
      userId: null,
      name: "Salma El-Sayed",
      displayName: "Salma El-Sayed",
      email: "salma.elsayed@nukhba.example",
      role: "employee",
      status: "pending",
      tripCount: 0,
      isLastActiveAdmin: false,
      invitedAt: "2026-12-15T09:00:00.000Z",
      joinedAt: null,
      createdAt: "2026-11-02T09:00:00.000Z",
    },
    {
      id: E2E_MEMBER_DISABLED_ID,
      organizationId: E2E_ORG_PRIMARY_ID,
      userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb06",
      name: "Rami Nabil",
      displayName: "Rami Nabil",
      email: "rami.nabil@nukhba.example",
      role: "employee",
      status: "disabled",
      tripCount: 0,
      isLastActiveAdmin: false,
      invitedAt: null,
      joinedAt: "2026-11-05T09:00:00.000Z",
      createdAt: "2026-11-01T09:00:00.000Z",
    },
  ];
}

const ENGLISH_MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"] ?? "http://127.0.0.1:3100";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type, Accept, X-Organization-Id",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  };
}

function fulfillJson(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders(route),
    body: JSON.stringify(body),
  });
}

function parseJsonBody(route: Route): Record<string, unknown> {
  const raw = route.request().postData();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export interface RecordedCorporateRequest {
  method: string;
  path: string;
  orgHeader: string | null;
  body?: Record<string, unknown>;
}

export interface CorporateMockOptions {
  getCurrentUser: () => AuthUser | null;
  setCurrentUser?: (user: AuthUser | null) => void;
  currentMonth?: string;
  primaryTaxId?: string | null;
  resendCooldown?: boolean;
  resendEmailUnavailable?: boolean;
}

export async function installCorporateApiMock(
  page: Page,
  options: CorporateMockOptions,
) {
  const currentMonth = options.currentMonth ?? "2026-12";
  const primaryTaxId =
    options.primaryTaxId !== undefined ? options.primaryTaxId : "123-456-789";
  let resendCooldown = options.resendCooldown ?? false;
  let resendEmailUnavailable = options.resendEmailUnavailable ?? false;

  const tripsByOrg: Record<string, MockTripEntry[]> = {
    [E2E_ORG_PRIMARY_ID]: createPrimaryOrgTrips(),
    [E2E_ORG_SECONDARY_ID]: createSecondaryOrgTrips(),
  };
  let members = createInitialMembers();
  let inviteCounter = 1;
  const recordedRequests: RecordedCorporateRequest[] = [];

  function computeSummary(): CorporateMemberSummaryApiDto {
    const summary: CorporateMemberSummaryApiDto = {
      total: members.length,
      active: 0,
      pending: 0,
      disabled: 0,
      activeAdmins: 0,
    };
    for (const member of members) {
      if (member.status === "active") {
        summary.active += 1;
        if (member.role === "admin") summary.activeAdmins += 1;
      } else if (member.status === "pending") {
        summary.pending += 1;
      } else if (member.status === "disabled") {
        summary.disabled += 1;
      }
    }
    return summary;
  }

  function hydrateMembers(): CorporateMemberApiDto[] {
    const { activeAdmins } = computeSummary();
    return members.map((member) => ({
      ...member,
      isLastActiveAdmin:
        member.role === "admin" &&
        member.status === "active" &&
        activeAdmins <= 1,
    }));
  }

  function resolveContext(route: Route) {
    const user = options.getCurrentUser();
    if (!user) {
      return {
        error: {
          status: 401,
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      } as const;
    }

    const rawHeader = route.request().headers()["x-organization-id"]?.trim();
    if (rawHeader) {
      const found = user.memberships.find(
        (m) => m.organizationId === rawHeader && m.status === "active",
      );
      if (!found) {
        return {
          error: {
            status: 403,
            code: "CORPORATE_MEMBERSHIP_REQUIRED",
            message: "Active corporate membership is required",
          },
        } as const;
      }
      return { user, membership: found } as const;
    }

    if (user.memberships.length === 0) {
      return {
        error: {
          status: 403,
          code: "CORPORATE_MEMBERSHIP_REQUIRED",
          message: "Active corporate membership is required",
        },
      } as const;
    }
    if (user.memberships.length > 1) {
      return {
        error: {
          status: 400,
          code: "ORGANIZATION_CONTEXT_REQUIRED",
          message:
            "Multiple active organizations found; specify the X-Organization-Id header",
        },
      } as const;
    }
    return { user, membership: user.memberships[0]! } as const;
  }

  function scopedOrgTrips(membership: ActiveOrganizationMembership) {
    const orgTrips = tripsByOrg[membership.organizationId] ?? [];
    return orgTrips
      .filter(
        (entry) =>
          membership.role === "admin" ||
          entry.trip.requesterMemberId === membership.memberId,
      )
      .sort(
        (a, b) =>
          b.trip.bookedAt.localeCompare(a.trip.bookedAt) ||
          b.trip.reference.localeCompare(a.trip.reference),
      );
  }

  function buildStatementSummaries(
    orgId: string,
  ): CorporateStatementSummaryApiDto[] {
    const orgTrips = tripsByOrg[orgId] ?? [];
    const byMonth = new Map<string, CorporateTripApiDto[]>();
    for (const entry of orgTrips) {
      const month = entry.trip.bookedAt.slice(0, 7);
      const list = byMonth.get(month) ?? [];
      list.push(entry.trip);
      byMonth.set(month, list);
    }
    return [...byMonth.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, monthTrips]) => {
        const [yearStr, monthStr] = month.split("-");
        const year = Number(yearStr);
        const monthNum = Number(monthStr);
        const start = new Date(Date.UTC(year, monthNum - 1, 1));
        const nextStart = new Date(Date.UTC(year, monthNum, 1));
        const periodEnd = new Date(nextStart.getTime() - 1);
        const cycle = month >= currentMonth ? "current" : "closed";
        const totalPaidCents = monthTrips.reduce(
          (sum, t) => sum + t.fareCents,
          0,
        );
        const cancelledFareCents = monthTrips
          .filter((t) => t.status === "cancelled")
          .reduce((sum, t) => sum + t.fareCents, 0);

        return {
          id: `STM-${month}` as `STM-${string}`,
          month,
          organizationId: orgId,
          periodStart: start.toISOString(),
          periodEnd: periodEnd.toISOString(),
          issuedAt:
            cycle === "current" ? start.toISOString() : nextStart.toISOString(),
          cycle,
          paymentStatus: "paid",
          currency: "USD",
          tripCount: monthTrips.length,
          completedCount: monthTrips.filter((t) => t.status === "completed")
            .length,
          cancelledCount: monthTrips.filter((t) => t.status === "cancelled")
            .length,
          totalPaidCents,
          cancelledFareCents,
        };
      });
  }

  await page.route("**/api/v1/corporate/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders(route) });
      return;
    }

    const url = new URL(request.url());
    const path = url.pathname;
    const orgHeader = request.headers()["x-organization-id"] ?? null;
    const body = request.postData() ? parseJsonBody(route) : undefined;
    recordedRequests.push({ method: request.method(), path, orgHeader, body });

    // POST /invitations/accept (auth only, no org context)
    if (
      path.endsWith("/api/v1/corporate/invitations/accept") &&
      request.method() === "POST"
    ) {
      const user = options.getCurrentUser();
      if (!user) {
        await fulfillJson(route, 401, {
          status: "fail",
          data: { code: "UNAUTHORIZED", message: "Authentication required" },
        });
        return;
      }
      if (!user.emailVerified) {
        await fulfillJson(route, 403, {
          status: "fail",
          data: {
            code: "EMAIL_VERIFICATION_REQUIRED",
            message: "Please verify your email address",
          },
        });
        return;
      }
      const body = parseJsonBody(route);
      const token = typeof body.token === "string" ? body.token.trim() : "";
      if (token !== E2E_VALID_INVITE_TOKEN) {
        await fulfillJson(route, 400, {
          status: "fail",
          data: {
            code: "INVALID_OR_EXPIRED_INVITE",
            message: "Invitation token is invalid or has expired",
          },
        });
        return;
      }
      if (
        user.memberships.some((m) => m.organizationId === E2E_ORG_PRIMARY_ID)
      ) {
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "MEMBER_ALREADY_ACTIVE",
            message: "Already an active member",
          },
        });
        return;
      }

      const newMembership: ActiveOrganizationMembership = {
        memberId: E2E_MEMBER_PENDING_ID,
        organizationId: E2E_ORG_PRIMARY_ID,
        organizationName: "Nukhba Executive Group",
        role: "employee",
        status: "active",
        joinedAt: "2026-12-29T10:00:00.000Z",
      };
      options.setCurrentUser?.({
        ...user,
        memberships: [...user.memberships, newMembership],
      });
      await fulfillJson(route, 200, {
        status: "success",
        data: { membership: newMembership },
      });
      return;
    }

    const ctx = resolveContext(route);
    if ("error" in ctx && ctx.error) {
      await fulfillJson(route, ctx.error.status, {
        status: "fail",
        data: { code: ctx.error.code, message: ctx.error.message },
      });
      return;
    }
    const { user, membership } = ctx;

    // GET /overview
    if (
      path.endsWith("/api/v1/corporate/overview") &&
      request.method() === "GET"
    ) {
      const month = url.searchParams.get("month") ?? currentMonth;
      const monthTrips = scopedOrgTrips(membership)
        .map((e) => e.trip)
        .filter((t) => t.bookedAt.startsWith(month));

      const totalTrips = monthTrips.length;
      const activeTrips = monthTrips.filter(
        (t) => t.status === "booked" || t.status === "inProgress",
      ).length;
      const completedTrips = monthTrips.filter(
        (t) => t.status === "completed",
      ).length;
      const cancelledTrips = monthTrips.filter(
        (t) => t.status === "cancelled",
      ).length;
      const monthlyPaidSpendCents = monthTrips.reduce(
        (sum, t) => sum + t.fareCents,
        0,
      );

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          organization: {
            id: membership.organizationId,
            name: membership.organizationName,
          },
          membership: {
            id: membership.memberId,
            organizationId: membership.organizationId,
            role: membership.role,
            status: "active",
            name: user.fullName,
            email: user.email,
            joinedAt: membership.joinedAt,
          },
          month,
          summary:
            membership.role === "admin"
              ? {
                  totalTrips,
                  activeTrips,
                  completedTrips,
                  cancelledTrips,
                  monthlyPaidSpendCents,
                  currency: "USD",
                }
              : {
                  totalTrips,
                  activeTrips,
                  completedTrips,
                  cancelledTrips,
                },
          recentTrips: monthTrips.slice(0, 10),
        },
      });
      return;
    }

    // GET /trips
    if (
      path.endsWith("/api/v1/corporate/trips") &&
      request.method() === "GET"
    ) {
      const pageNum = Math.max(
        1,
        Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
      );
      const limit = Math.min(
        100,
        Math.max(
          1,
          Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20,
        ),
      );
      const monthParam = url.searchParams.get("month") ?? "all";
      const statusParam = url.searchParams.get("status") ?? "all";
      const searchParam = (url.searchParams.get("search") ?? "")
        .trim()
        .toLowerCase();

      const allScoped = scopedOrgTrips(membership).map((e) => e.trip);
      const availableMonths = [
        ...new Set(allScoped.map((t) => t.bookedAt.slice(0, 7))),
      ].sort((a, b) => b.localeCompare(a));

      let filtered = [...allScoped];
      if (monthParam !== "all") {
        filtered = filtered.filter((t) => t.bookedAt.startsWith(monthParam));
      }
      if (statusParam !== "all") {
        filtered = filtered.filter((t) => t.status === statusParam);
      }
      if (searchParam) {
        const hasSearchableTerm = /[\p{L}\p{N}]/u.test(searchParam);
        filtered = hasSearchableTerm
          ? filtered.filter((t) =>
              [
                t.reference,
                t.receiptReference ?? "",
                t.passengerName,
                t.requesterName,
                t.pickupLocation,
                t.dropoffLocation ?? "",
              ].some((v) => v.toLowerCase().includes(searchParam)),
            )
          : [];
      }

      const total = filtered.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const slice = filtered.slice((pageNum - 1) * limit, pageNum * limit);

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          trips: slice,
          availableMonths,
          pagination: { page: pageNum, limit, total, totalPages },
        },
      });
      return;
    }

    // GET /trips/:reference
    const tripDetailMatch = /\/api\/v1\/corporate\/trips\/([^/]+)$/.exec(path);
    if (tripDetailMatch && request.method() === "GET") {
      const ref = decodeURIComponent(tripDetailMatch[1]!);
      const entry = scopedOrgTrips(membership).find(
        (e) => e.trip.reference === ref || e.trip.id === ref,
      );
      if (!entry) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "TRIP_NOT_FOUND",
            message: "Corporate trip was not found",
          },
        });
        return;
      }

      const detail: CorporateTripDetailApiDto = {
        ...entry.trip,
        contactName: entry.trip.requesterName,
        contactEmail: entry.contactEmail,
        contactPhone: entry.contactPhone,
        receipt: entry.trip.receiptReference
          ? {
              id: `55555555-5555-4555-8555-${entry.trip.id.slice(-12)}`,
              receiptReference: entry.trip.receiptReference,
              amountCents: entry.trip.fareCents,
              currency: entry.trip.currency,
              issuedAt: entry.trip.bookedAt,
            }
          : null,
      };
      await fulfillJson(route, 200, {
        status: "success",
        data: { trip: detail },
      });
      return;
    }

    // Admin-only routes below
    if (membership.role !== "admin") {
      await fulfillJson(route, 403, {
        status: "fail",
        data: {
          code: "CORPORATE_ADMIN_REQUIRED",
          message: "Corporate administrator access is required",
        },
      });
      return;
    }

    // GET /statements
    if (
      path.endsWith("/api/v1/corporate/statements") &&
      request.method() === "GET"
    ) {
      const pageNum = Math.max(
        1,
        Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
      );
      const limit = Math.min(
        100,
        Math.max(
          1,
          Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20,
        ),
      );
      const periodParam = url.searchParams.get("period") ?? "all";
      const searchParam = (url.searchParams.get("search") ?? "")
        .trim()
        .toLowerCase();

      const allStatements = buildStatementSummaries(membership.organizationId);
      const latestStatement = allStatements[0] ?? null;
      const availablePeriods = allStatements.map((s) => s.month);

      const filtered = allStatements.filter((statement) => {
        if (periodParam !== "all" && statement.month !== periodParam) {
          return false;
        }
        if (!searchParam) return true;
        const [y, m] = statement.month.split("-").map(Number);
        const enLabel = ENGLISH_MONTH_FMT.format(
          new Date(Date.UTC(y!, m! - 1, 1)),
        ).toLowerCase();
        return (
          statement.id.toLowerCase().includes(searchParam) ||
          statement.month.toLowerCase().includes(searchParam) ||
          enLabel.includes(searchParam)
        );
      });

      const total = filtered.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const slice = filtered.slice((pageNum - 1) * limit, pageNum * limit);

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          organization: {
            id: membership.organizationId,
            name: membership.organizationName,
            taxId:
              membership.organizationId === E2E_ORG_PRIMARY_ID
                ? primaryTaxId
                : null,
          },
          latestStatement,
          availablePeriods,
          statements: slice,
          pagination: { page: pageNum, limit, total, totalPages },
        },
      });
      return;
    }

    // GET /statements/:id
    const statementDetailMatch =
      /\/api\/v1\/corporate\/statements\/([^/]+)$/.exec(path);
    if (statementDetailMatch && request.method() === "GET") {
      const id = decodeURIComponent(statementDetailMatch[1]!);
      const allStatements = buildStatementSummaries(membership.organizationId);
      const found = allStatements.find((s) => s.id === id);
      if (!found) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "STATEMENT_NOT_FOUND",
            message: "Corporate expense statement was not found",
          },
        });
        return;
      }

      const monthTrips = (tripsByOrg[membership.organizationId] ?? [])
        .map((e) => e.trip)
        .filter((t) => t.bookedAt.startsWith(found.month))
        .sort(
          (a, b) =>
            b.bookedAt.localeCompare(a.bookedAt) ||
            b.reference.localeCompare(a.reference),
        );

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          organization: {
            id: membership.organizationId,
            name: membership.organizationName,
            taxId:
              membership.organizationId === E2E_ORG_PRIMARY_ID
                ? primaryTaxId
                : null,
          },
          statement: {
            ...found,
            trips: monthTrips,
          },
        },
      });
      return;
    }

    // GET /members
    if (
      path.endsWith("/api/v1/corporate/members") &&
      request.method() === "GET"
    ) {
      const pageNum = Math.max(
        1,
        Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
      );
      const limit = Math.min(
        100,
        Math.max(
          1,
          Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20,
        ),
      );
      const statusParam = url.searchParams.get("status") ?? "all";
      const searchParam = (url.searchParams.get("search") ?? "")
        .trim()
        .toLowerCase();

      const summary = computeSummary();
      let filtered = hydrateMembers();
      if (statusParam !== "all") {
        filtered = filtered.filter((m) => m.status === statusParam);
      }
      if (searchParam) {
        filtered = filtered.filter(
          (m) =>
            m.name.toLowerCase().includes(searchParam) ||
            m.email.toLowerCase().includes(searchParam),
        );
      }

      const total = filtered.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const slice = filtered.slice((pageNum - 1) * limit, pageNum * limit);

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          summary,
          members: slice,
          pagination: { page: pageNum, limit, total, totalPages },
        },
      });
      return;
    }

    // POST /members/invite
    if (
      path.endsWith("/api/v1/corporate/members/invite") &&
      request.method() === "POST"
    ) {
      const body = parseJsonBody(route);
      const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const role = body.role === "admin" ? "admin" : "employee";
      const fullName =
        typeof body.fullName === "string" && body.fullName.trim().length > 0
          ? body.fullName.trim()
          : null;

      const existing = members.find((m) => m.email === email);
      if (existing) {
        const code =
          existing.status === "active"
            ? "MEMBER_ALREADY_ACTIVE"
            : existing.status === "pending"
              ? "MEMBER_ALREADY_PENDING"
              : "MEMBER_ALREADY_DISABLED";
        await fulfillJson(route, 409, {
          status: "fail",
          data: { code, message: `Duplicate member (${existing.status})` },
        });
        return;
      }

      const idSuffix = String(inviteCounter++).padStart(12, "0");
      const nowIso = "2026-12-29T10:00:00.000Z";
      const created: CorporateMemberApiDto = {
        id: `66666666-6666-4666-8666-${idSuffix}`,
        organizationId: membership.organizationId,
        userId: null,
        name: fullName ?? email,
        displayName: fullName,
        email,
        role,
        status: "pending",
        tripCount: 0,
        isLastActiveAdmin: false,
        invitedAt: nowIso,
        joinedAt: null,
        createdAt: nowIso,
      };
      members = [created, ...members];
      await fulfillJson(route, 201, {
        status: "success",
        data: { member: created, summary: computeSummary() },
      });
      return;
    }

    // Member action routes
    const memberActionMatch =
      /\/api\/v1\/corporate\/members\/([^/]+)\/(resend-invite|cancel-invite|role|disable|reactivate)$/.exec(
        path,
      );
    if (memberActionMatch) {
      const memberId = decodeURIComponent(memberActionMatch[1]!);
      const action = memberActionMatch[2]!;
      const targetIndex = members.findIndex((m) => m.id === memberId);
      if (targetIndex < 0) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "MEMBER_NOT_FOUND",
            message: "Corporate member was not found",
          },
        });
        return;
      }
      const target = members[targetIndex]!;

      if (action === "resend-invite" && request.method() === "POST") {
        if (resendEmailUnavailable) {
          await fulfillJson(route, 503, {
            status: "error",
            code: "EMAIL_DELIVERY_UNAVAILABLE",
            message:
              "Unable to send email right now. Please try again shortly.",
          });
          return;
        }
        if (resendCooldown) {
          await fulfillJson(route, 429, {
            status: "fail",
            data: {
              code: "INVITE_RESEND_COOLDOWN",
              message: "Please wait before resending this invitation",
            },
          });
          return;
        }
        const updated = { ...target, invitedAt: "2026-12-29T12:00:00.000Z" };
        members = members.map((m, i) => (i === targetIndex ? updated : m));
        await fulfillJson(route, 200, {
          status: "success",
          data: { member: updated, expiresAt: "2027-01-05T12:00:00.000Z" },
        });
        return;
      }

      if (action === "cancel-invite" && request.method() === "POST") {
        members = members.filter((m) => m.id !== memberId);
        await fulfillJson(route, 200, {
          status: "success",
          data: { cancelledMemberId: memberId, summary: computeSummary() },
        });
        return;
      }

      if (action === "role" && request.method() === "PATCH") {
        const body = parseJsonBody(route);
        const nextRole: "admin" | "employee" =
          body.role === "admin" ? "admin" : "employee";
        const { activeAdmins } = computeSummary();
        if (
          target.role === "admin" &&
          nextRole === "employee" &&
          activeAdmins <= 1
        ) {
          await fulfillJson(route, 409, {
            status: "fail",
            data: {
              code: "LAST_ACTIVE_ADMIN",
              message: "Organization must retain at least one active admin",
            },
          });
          return;
        }
        const updated = { ...target, role: nextRole };
        members = members.map((m, i) => (i === targetIndex ? updated : m));
        const hydrated = hydrateMembers().find((m) => m.id === memberId)!;
        await fulfillJson(route, 200, {
          status: "success",
          data: { member: hydrated, summary: computeSummary() },
        });
        return;
      }

      if (action === "disable" && request.method() === "POST") {
        const { activeAdmins } = computeSummary();
        if (target.role === "admin" && activeAdmins <= 1) {
          await fulfillJson(route, 409, {
            status: "fail",
            data: {
              code: "LAST_ACTIVE_ADMIN",
              message: "Organization must retain at least one active admin",
            },
          });
          return;
        }
        const updated = { ...target, status: "disabled" as const };
        members = members.map((m, i) => (i === targetIndex ? updated : m));
        const hydrated = hydrateMembers().find((m) => m.id === memberId)!;
        await fulfillJson(route, 200, {
          status: "success",
          data: { member: hydrated, summary: computeSummary() },
        });
        return;
      }

      if (action === "reactivate" && request.method() === "POST") {
        const updated = { ...target, status: "active" as const };
        members = members.map((m, i) => (i === targetIndex ? updated : m));
        const hydrated = hydrateMembers().find((m) => m.id === memberId)!;
        await fulfillJson(route, 200, {
          status: "success",
          data: { member: hydrated, summary: computeSummary() },
        });
        return;
      }
    }

    await fulfillJson(route, 404, {
      status: "fail",
      data: { code: "ROUTE_NOT_FOUND", message: `Route ${path} not found` },
    });
  });

  return {
    getRecordedRequests: () => [...recordedRequests],
    clearRecordedRequests: () => {
      recordedRequests.length = 0;
    },
    setResendCooldown: (value: boolean) => {
      resendCooldown = value;
    },
    setResendEmailUnavailable: (value: boolean) => {
      resendEmailUnavailable = value;
    },
  };
}

export async function setupCorporateSession(
  page: Page,
  initialUser: AuthUser | null = E2E_ADMIN_USER,
  options: Omit<CorporateMockOptions, "getCurrentUser" | "setCurrentUser"> = {},
) {
  const authMock = await installAuthApiMock(page, { initialUser });
  const corporateMock = await installCorporateApiMock(page, {
    ...options,
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
  });
  return { authMock, corporateMock };
}
