// @vitest-environment jsdom

import { useState, type ReactNode } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as CorporateApiModule from "@/lib/api/corporate";
import type { CorporateStatementSummaryApiDto } from "@/lib/api/corporate";
import en from "../../../../messages/en.json";
import ar from "../../../../messages/ar.json";
import fr from "../../../../messages/fr.json";
import { CorporateExpenses, type ExpensesData } from "./corporate-expenses";
import { CorporateWorkspaceProvider } from "./workspace-context";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";
const labels = en.dashboard.expenses;

const { mockListCorporateStatements, mockReplace, mockRouter } = vi.hoisted(
  () => {
    const replace = vi.fn();
    return {
      mockListCorporateStatements: vi.fn(),
      mockReplace: replace,
      mockRouter: { replace },
    };
  },
);

vi.mock("@/lib/api/corporate", async (importOriginal) => {
  const actual = await importOriginal<typeof CorporateApiModule>();
  return {
    ...actual,
    listCorporateStatements: mockListCorporateStatements,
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

const DEC_STATEMENT: CorporateStatementSummaryApiDto = {
  id: "STM-2026-12",
  month: "2026-12",
  organizationId: ORG_ID,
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
};

const NOV_STATEMENT: CorporateStatementSummaryApiDto = {
  id: "STM-2026-11",
  month: "2026-11",
  organizationId: ORG_ID,
  periodStart: "2026-11-01T00:00:00.000Z",
  periodEnd: "2026-11-30T23:59:59.999Z",
  issuedAt: "2026-12-01T00:00:00.000Z",
  cycle: "closed",
  paymentStatus: "paid",
  currency: "USD",
  tripCount: 1,
  completedCount: 1,
  cancelledCount: 0,
  totalPaidCents: 14000,
  cancelledFareCents: 0,
};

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

function renderExpenses({
  role = "admin",
  locale = "en",
  data,
  withRoleHarness = false,
}: {
  role?: "admin" | "employee";
  locale?: "ar" | "en" | "fr";
  data?: ExpensesData;
  withRoleHarness?: boolean;
} = {}) {
  const activeLabels =
    locale === "ar"
      ? ar.dashboard.expenses
      : locale === "fr"
        ? fr.dashboard.expenses
        : en.dashboard.expenses;
  if (withRoleHarness) {
    return render(
      <RoleHarness initialRole={role}>
        <CorporateExpenses labels={activeLabels} locale={locale} data={data} />
      </RoleHarness>,
    );
  }
  return render(
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <CorporateExpenses labels={activeLabels} locale={locale} data={data} />
    </CorporateWorkspaceProvider>,
  );
}

beforeEach(() => {
  mockListCorporateStatements.mockReset();
  mockReplace.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CorporateExpenses", () => {
  it("fetches live statements for admins with cancelledFareCents hero, pagination, and period filter", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    mockListCorporateStatements
      .mockResolvedValueOnce({
        organization: {
          id: ORG_ID,
          name: "Nukhba Executive Group",
          taxId: "123-456-789",
        },
        latestStatement: DEC_STATEMENT,
        availablePeriods: ["2026-12", "2026-11"],
        statements: [DEC_STATEMENT, NOV_STATEMENT],
        pagination: { page: 1, limit: 10, total: 12, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        organization: {
          id: ORG_ID,
          name: "Nukhba Executive Group",
          taxId: "123-456-789",
        },
        latestStatement: DEC_STATEMENT,
        availablePeriods: ["2026-12", "2026-11"],
        statements: [NOV_STATEMENT],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    const { container } = renderExpenses();

    await waitFor(() => {
      expect(container.querySelector("[data-expense-hero]")).not.toBeNull();
    });

    const hero = container.querySelector("[data-expense-hero]") as HTMLElement;
    expect(hero).toHaveTextContent("$2,050");
    expect(hero).toHaveTextContent("$120");
    expect(hero).toHaveTextContent("STM-2026-12");
    expect(
      within(hero).getByRole("link", { name: labels.hero.viewStatement }),
    ).toHaveAttribute("href", "/dashboard/expenses/STM-2026-12");
    expect(
      container.querySelector("[data-workspace-pagination='statements']"),
    ).not.toBeNull();

    fireEvent.change(container.querySelector("[data-expense-period]")!, {
      target: { value: "2026-11" },
    });

    await waitFor(() => {
      expect(mockListCorporateStatements).toHaveBeenLastCalledWith(
        expect.objectContaining({ period: "2026-11", page: 1 }),
        expect.any(AbortSignal),
      );
    });
    expect(setItem).not.toHaveBeenCalled();
  });

  it("enforces synchronous employee RBAC gating with ZERO /statements API requests", () => {
    const { container } = renderExpenses({ role: "employee" });

    expect(
      container.querySelector("[data-expenses-restricted]"),
    ).not.toBeNull();
    expect(mockListCorporateStatements).not.toHaveBeenCalled();
    expect(container.querySelector("[data-expense-hero]")).toBeNull();
    expect(container.querySelector("[data-statement-row]")).toBeNull();
  });

  it("unmounts admin statements immediately when role drops to employee", async () => {
    mockListCorporateStatements.mockResolvedValueOnce({
      organization: {
        id: ORG_ID,
        name: "Nukhba Executive Group",
        taxId: "123-456-789",
      },
      latestStatement: DEC_STATEMENT,
      availablePeriods: ["2026-12"],
      statements: [DEC_STATEMENT],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const { container } = renderExpenses({ withRoleHarness: true });
    await waitFor(() => {
      expect(container.querySelector("[data-expense-hero]")).not.toBeNull();
    });

    fireEvent.click(screen.getByRole("button", { name: "Switch to employee" }));
    expect(
      container.querySelector("[data-expenses-restricted]"),
    ).not.toBeNull();
    expect(container.querySelector("[data-expense-hero]")).toBeNull();
  });

  it("renders error alert with Retry and recovers when fetch succeeds", async () => {
    mockListCorporateStatements
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce({
        organization: { id: ORG_ID, name: "Nukhba", taxId: null },
        latestStatement: null,
        availablePeriods: [],
        statements: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      });

    const { container } = renderExpenses();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(labels.errorTitle);
    });

    fireEvent.click(
      container.querySelector("[data-corporate-expenses-retry]")!,
    );
    await waitFor(() => {
      expect(screen.getByText(labels.emptyTitle)).toBeVisible();
    });
  });

  it("inflects singular result counts in English and French", () => {
    const enOne = renderExpenses({
      data: {
        status: "ready",
        organization: { id: ORG_ID, name: "Nukhba", taxId: null },
        latestStatement: NOV_STATEMENT,
        availablePeriods: ["2026-11"],
        statements: [NOV_STATEMENT],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(
      enOne.container.querySelector("[data-statement-count]"),
    ).toHaveAttribute("aria-label", "Showing 1 statement");
    enOne.unmount();

    const frOne = renderExpenses({
      locale: "fr",
      data: {
        status: "ready",
        organization: { id: ORG_ID, name: "Nukhba", taxId: null },
        latestStatement: NOV_STATEMENT,
        availablePeriods: ["2026-11"],
        statements: [NOV_STATEMENT],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(
      frOne.container.querySelector("[data-statement-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 1 relevé");
  });

  it("isolates interpolated Arabic currency amount inside <bdi dir='ltr'> in grossNote with no US$", () => {
    const { container } = renderExpenses({
      locale: "ar",
      data: {
        status: "ready",
        organization: { id: ORG_ID, name: "Nukhba", taxId: null },
        latestStatement: DEC_STATEMENT,
        availablePeriods: ["2026-12"],
        statements: [DEC_STATEMENT],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    const note = container.querySelector("[data-expense-gross-note]")!;
    const bdi = note.querySelector("bdi[dir='ltr']");
    expect(bdi).not.toBeNull();
    expect(bdi).toHaveTextContent("$120");
    expect(note.textContent).not.toContain("US$");
  });
});
