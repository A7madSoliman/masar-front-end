// @vitest-environment jsdom

import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as CorporateApiModule from "@/lib/api/corporate";
import type { GetCorporateOverviewResponse } from "@/lib/api/corporate";
import { ApiClientError } from "@/lib/api/client";
import en from "../../../../messages/en.json";
import { CorporateOverview, type OverviewData } from "./corporate-overview";
import { CorporateWorkspaceProvider } from "./workspace-context";
import type { CorporateRole } from "../model/types";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";

const { mockGetCorporateOverview, mockReplace, mockRouter } = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockGetCorporateOverview: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
  };
});

vi.mock("@/lib/api/corporate", async (importOriginal) => {
  const actual = await importOriginal<typeof CorporateApiModule>();
  return {
    ...actual,
    getCorporateOverview: mockGetCorporateOverview,
  };
});

vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => mockRouter,
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function makeOverviewResponse(
  role: CorporateRole = "admin",
): GetCorporateOverviewResponse {
  return {
    organization: { id: ORG_ID, name: "Nukhba Executive Group" },
    membership: {
      id: MEMBER_ID,
      organizationId: ORG_ID,
      role,
      status: "active",
      name: role === "admin" ? "Layla Mansour" : "Omar Farouk",
      email: role === "admin" ? "layla@nukhba.example" : "omar@nukhba.example",
      joinedAt: "2026-11-01T09:00:00.000Z",
    },
    month: "2026-12",
    summary:
      role === "admin"
        ? {
            totalTrips: 10,
            activeTrips: 4,
            completedTrips: 5,
            cancelledTrips: 1,
            monthlyPaidSpendCents: 205000,
            currency: "USD",
          }
        : {
            totalTrips: 3,
            activeTrips: 1,
            completedTrips: 2,
            cancelledTrips: 0,
          },
    recentTrips: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        organizationId: ORG_ID,
        reference: "MSR-20261218-0007",
        receiptReference: "RCP-202612-0007",
        requesterMemberId: MEMBER_ID,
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
      },
    ],
  };
}

function renderOverview(role: CorporateRole = "admin", data?: OverviewData) {
  return render(
    <CorporateWorkspaceProvider
      initialMemberships={[
        {
          memberId: MEMBER_ID,
          organizationId: ORG_ID,
          organizationName: "Nukhba Executive Group",
          role,
          status: "active",
          joinedAt: "2026-11-01T09:00:00.000Z",
        },
      ]}
    >
      <CorporateOverview
        labels={en.dashboard.overview}
        locale="en"
        data={data}
      />
    </CorporateWorkspaceProvider>,
  );
}

beforeEach(() => {
  mockGetCorporateOverview.mockReset();
  mockReplace.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CorporateOverview", () => {
  it("fetches live overview data for admins with four KPIs, cents formatting, and booked-by cue", async () => {
    mockGetCorporateOverview.mockResolvedValueOnce(
      makeOverviewResponse("admin"),
    );
    const { container } = renderOverview("admin");

    await waitFor(() => {
      expect(container.querySelectorAll("[data-kpi-card]")).toHaveLength(4);
    });

    expect(mockGetCorporateOverview).toHaveBeenCalledWith(
      { organizationId: undefined },
      expect.any(AbortSignal),
    );
    expect(
      container.querySelector("[data-kpi-card='spend']"),
    ).toHaveTextContent("$2,050");
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(1);
    expect(screen.getAllByText("Booked by Omar Farouk").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByRole("link", { name: en.dashboard.overview.viewAllTrips }),
    ).toHaveAttribute("href", "/dashboard/trips");
  });

  it("renders three KPIs and omits spend for employees when monthlyPaidSpendCents is absent", async () => {
    mockGetCorporateOverview.mockResolvedValueOnce(
      makeOverviewResponse("employee"),
    );
    const { container } = renderOverview("employee");

    await waitFor(() => {
      expect(container.querySelectorAll("[data-kpi-card]")).toHaveLength(3);
    });
    expect(container.querySelector("[data-kpi-card='spend']")).toBeNull();
  });

  it("renders an error alert with Retry and recovers when live fetch fails then succeeds", async () => {
    mockGetCorporateOverview
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(makeOverviewResponse("admin"));

    const { container } = renderOverview("admin");

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        en.dashboard.overview.errorTitle,
      );
    });

    fireEvent.click(
      container.querySelector("[data-corporate-overview-retry]")!,
    );

    await waitFor(() => {
      expect(container.querySelectorAll("[data-kpi-card]")).toHaveLength(4);
    });
    expect(mockGetCorporateOverview).toHaveBeenCalledTimes(2);
  });

  it("redirects to /login on 401 UNAUTHORIZED", async () => {
    mockGetCorporateOverview.mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 401,
        code: "UNAUTHORIZED",
        message: "Authentication required",
      }),
    );

    renderOverview("admin");

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("renders loading and empty states when overridden via data prop", () => {
    const loadingView = renderOverview("admin", { status: "loading" });
    expect(screen.getByRole("status")).toHaveTextContent(
      en.dashboard.overview.loading,
    );
    loadingView.unmount();

    renderOverview("admin", {
      status: "ready",
      month: "2026-12",
      summary: {
        totalTrips: 0,
        activeTrips: 0,
        completedTrips: 0,
        cancelledTrips: 0,
        monthlyPaidSpendCents: 0,
        currency: "USD",
      },
      recentTrips: [],
    });
    expect(screen.getByText(en.dashboard.overview.emptyTitle)).toBeVisible();
  });
});
