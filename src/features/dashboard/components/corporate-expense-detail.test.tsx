// @vitest-environment jsdom

import { useState, type ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import type * as CorporateApiModule from "@/lib/api/corporate";
import type { GetCorporateStatementDetailResponse } from "@/lib/api/corporate";
import en from "../../../../messages/en.json";
import ar from "../../../../messages/ar.json";
import {
  CorporateExpenseDetail,
  type ExpenseDetailData,
} from "./corporate-expense-detail";
import { CorporateWorkspaceProvider } from "./workspace-context";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";
const labels = en.dashboard.expenses;

const { mockGetCorporateStatementDetail, mockReplace, mockRouter } = vi.hoisted(
  () => {
    const replace = vi.fn();
    return {
      mockGetCorporateStatementDetail: vi.fn(),
      mockReplace: replace,
      mockRouter: { replace },
    };
  },
);

vi.mock("@/lib/api/corporate", async (importOriginal) => {
  const actual = await importOriginal<typeof CorporateApiModule>();
  return {
    ...actual,
    getCorporateStatementDetail: mockGetCorporateStatementDetail,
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

function makeStatementDetailResponse(
  taxId: string | null = "123-456-789",
): GetCorporateStatementDetailResponse {
  return {
    organization: {
      id: ORG_ID,
      name: "Nukhba Executive Group",
      taxId,
    },
    statement: {
      id: "STM-2026-12",
      month: "2026-12",
      organizationId: ORG_ID,
      periodStart: "2026-12-01T00:00:00.000Z",
      periodEnd: "2026-12-31T23:59:59.999Z",
      issuedAt: "2026-12-01T00:00:00.000Z",
      cycle: "current",
      paymentStatus: "paid",
      currency: "USD",
      tripCount: 2,
      completedCount: 1,
      cancelledCount: 1,
      totalPaidCents: 36000,
      cancelledFareCents: 12000,
      trips: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          organizationId: ORG_ID,
          reference: "MSR-20261205-0002",
          receiptReference: "RCP-202612-0002",
          requesterMemberId: MEMBER_ID,
          requesterName: "Omar Farouk",
          passengerName: "Nadia Rashed",
          passengerPhone: null,
          bookedForSomeoneElse: true,
          status: "completed",
          paymentStatus: "paid",
          service: "hourly",
          timing: "scheduled",
          pickupLocation: "MASAR New Cairo HQ",
          dropoffLocation: null,
          hours: 4,
          scheduledAt: "2026-12-06T07:30:00.000Z",
          bookedAt: "2026-12-05T13:15:00.000Z",
          vehicleClassSlug: "luxury-sedan",
          vehicleClassName: "First-Class Sedan",
          vehicleModel: "Mercedes-Benz S-Class",
          pricingKind: "customQuote",
          packageId: null,
          fareCents: 24000,
          currency: "USD",
          isAirportPickup: false,
          flightNumber: null,
        },
        {
          id: "44444444-4444-4444-8444-444444444444",
          organizationId: ORG_ID,
          reference: "MSR-20261208-0003",
          receiptReference: "RCP-202612-0003",
          requesterMemberId: MEMBER_ID,
          requesterName: "Hana Youssef",
          passengerName: "Hana Youssef",
          passengerPhone: null,
          bookedForSomeoneElse: false,
          status: "cancelled",
          paymentStatus: "paid",
          service: "pointToPoint",
          timing: "scheduled",
          pickupLocation: "Maadi",
          dropoffLocation: "Smart Village",
          hours: null,
          scheduledAt: "2026-12-08T08:15:00.000Z",
          bookedAt: "2026-12-08T07:45:00.000Z",
          vehicleClassSlug: "executive-sedan",
          vehicleClassName: "Executive Sedan",
          vehicleModel: null,
          pricingKind: "customQuote",
          packageId: null,
          fareCents: 12000,
          currency: "USD",
          isAirportPickup: false,
          flightNumber: null,
        },
      ],
    },
  };
}

function makeMembership(role: "admin" | "employee") {
  return [
    {
      memberId: MEMBER_ID,
      organizationId: ORG_ID,
      organizationName: "Nukhba Executive Group",
      role,
      status: "active" as const,
      joinedAt: "2026-11-01T09:00:00.000Z",
    },
  ];
}

function RoleHarness({
  initialRole,
  children,
}: {
  initialRole: "admin" | "employee";
  children: ReactNode;
}) {
  const [role, setRole] = useState<"admin" | "employee">(initialRole);
  return (
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <button type="button" onClick={() => setRole("employee")}>
        Switch to employee
      </button>
      {children}
    </CorporateWorkspaceProvider>
  );
}

function renderDetail({
  id = "STM-2026-12",
  role = "admin",
  data,
  withRoleHarness = false,
}: {
  id?: string;
  role?: "admin" | "employee";
  data?: ExpenseDetailData;
  withRoleHarness?: boolean;
} = {}) {
  if (withRoleHarness) {
    return render(
      <RoleHarness initialRole={role}>
        <CorporateExpenseDetail
          id={id}
          labels={labels}
          locale="en"
          data={data}
        />
      </RoleHarness>,
    );
  }
  return render(
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <CorporateExpenseDetail id={id} labels={labels} locale="en" data={data} />
    </CorporateWorkspaceProvider>,
  );
}

beforeEach(() => {
  mockGetCorporateStatementDetail.mockReset();
  mockReplace.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CorporateExpenseDetail", () => {
  it("fetches live statement detail, renders organization tax ID, trips, cancelledFareCents, and print letterhead", async () => {
    mockGetCorporateStatementDetail.mockResolvedValueOnce(
      makeStatementDetailResponse("123-456-789"),
    );

    const { container } = renderDetail();

    await waitFor(() => {
      expect(
        container.querySelector("[data-statement-total]"),
      ).toHaveTextContent("$360");
    });

    expect(
      container.querySelector("[data-organization-tax-id]"),
    ).toHaveTextContent("123-456-789");
    expect(
      container.querySelector("[data-statement-cancelled-note]"),
    ).toHaveTextContent("$120");
    expect(
      screen.getAllByText("Requested by Omar Farouk").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(labels.detail.trips.noDropoff).length,
    ).toBeGreaterThan(0);

    const letterhead = container.querySelector(
      "[data-expense-letterhead]",
    ) as HTMLElement;
    expect(letterhead.className).toContain("hidden");
    expect(letterhead.className).toContain("print:flex");
  });

  it("renders em-dash fallback when organization taxId is null", async () => {
    mockGetCorporateStatementDetail.mockResolvedValueOnce(
      makeStatementDetailResponse(null),
    );

    const { container } = renderDetail();

    await waitFor(() => {
      expect(
        container.querySelector("[data-organization-tax-id]"),
      ).toHaveTextContent("—");
    });
  });

  it("renders localized unavailable card on 404 STATEMENT_NOT_FOUND", async () => {
    mockGetCorporateStatementDetail.mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 404,
        code: "STATEMENT_NOT_FOUND",
        message: "Corporate expense statement was not found",
      }),
    );

    const { container } = renderDetail({ id: "STM-2025-01" });

    await waitFor(() => {
      expect(container.querySelector("[data-statement-empty]")).not.toBeNull();
    });
    expect(screen.getByText(labels.detail.emptyTitle)).toBeVisible();
  });

  it("enforces synchronous employee RBAC gating with ZERO /statements/:id API requests", () => {
    const { container } = renderDetail({ role: "employee" });

    expect(
      container.querySelector("[data-expenses-restricted]"),
    ).not.toBeNull();
    expect(mockGetCorporateStatementDetail).not.toHaveBeenCalled();
    expect(container.querySelector("[data-organization-tax-id]")).toBeNull();
    expect(container.querySelector("[data-statement-total]")).toBeNull();
  });

  it("renders error alert with Retry and recovers when fetch succeeds", async () => {
    mockGetCorporateStatementDetail
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce(makeStatementDetailResponse("123-456-789"));

    const { container } = renderDetail();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        labels.detail.errorTitle,
      );
    });

    fireEvent.click(
      container.querySelector("[data-corporate-statement-retry]")!,
    );
    await waitFor(() => {
      expect(
        container.querySelector("[data-statement-total]"),
      ).toHaveTextContent("$360");
    });
  });

  it("isolates interpolated Arabic currency amount inside <bdi dir='ltr'> in cancelledNote with no US$", async () => {
    mockGetCorporateStatementDetail.mockResolvedValueOnce(
      makeStatementDetailResponse("123-456-789"),
    );

    const { container } = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateExpenseDetail
          id="STM-2026-12"
          labels={ar.dashboard.expenses}
          locale="ar"
        />
      </CorporateWorkspaceProvider>,
    );

    await waitFor(() => {
      expect(
        container.querySelector("[data-statement-cancelled-note]"),
      ).not.toBeNull();
    });
    const note = container.querySelector("[data-statement-cancelled-note]")!;
    const bdi = note.querySelector("bdi[dir='ltr']");
    expect(bdi).not.toBeNull();
    expect(bdi).toHaveTextContent("$120");
    expect(note.textContent).not.toContain("US$");
  });
});
