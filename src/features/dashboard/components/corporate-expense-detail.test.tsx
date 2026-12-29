// @vitest-environment jsdom

import { useState, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import {
  CorporateExpenseDetail,
  type ExpenseDetailData,
} from "./corporate-expense-detail";
import { CorporateWorkspaceProvider } from "./workspace-context";

vi.mock("@/lib/i18n/navigation", () => ({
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

const labels = en.dashboard.expenses;

function makeMembership(role: "admin" | "employee") {
  return [
    {
      memberId: "33333333-3333-4333-8333-333333333333",
      organizationId: "11111111-1111-4111-8111-111111111111",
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
      <button type="button" onClick={() => setRole("admin")}>
        Switch to admin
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

describe("CorporateExpenseDetail", () => {
  it("renders the December statement metadata, receipt references, trips and reconciled totals", () => {
    const { container } = renderDetail();

    expect(
      screen.getByRole("heading", { level: 1, name: labels.detail.title }),
    ).toBeVisible();

    const breadcrumb = screen.getByRole("navigation", {
      name: labels.detail.breadcrumbLabel,
    });
    expect(
      within(breadcrumb).getByRole("link", { name: labels.title }),
    ).toHaveAttribute("href", "/dashboard/expenses");
    expect(
      within(breadcrumb).getByText(labels.detail.breadcrumbCurrent),
    ).toHaveAttribute("aria-current", "page");

    expect(
      screen.getByRole("button", { name: labels.detail.print }),
    ).toBeVisible();
    expect(screen.getByText(labels.detail.printHint)).toBeVisible();
    expect(screen.getByText("Nukhba Executive Group")).toBeVisible();
    expect(screen.getByText("123-456-789")).toBeVisible();
    expect(
      screen.getByText(labels.detail.organization.marketValue),
    ).toBeVisible();
    expect(screen.getAllByText("STM-2026-12").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(labels.paymentStatus.paid).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(labels.cycle.current).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Dec 1, 2026").length).toBeGreaterThan(0);

    expect(
      container.querySelectorAll("[data-statement-trip-row]"),
    ).toHaveLength(10);
    expect(
      container.querySelectorAll("[data-statement-trip-card]"),
    ).toHaveLength(10);
    expect(screen.getAllByText("RCP-202612-0003").length).toBeGreaterThan(0);
    expect(screen.getAllByText("MSR-20261208-0003").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Requested by Omar Farouk").length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Nadia Rashed").length).toBeGreaterThan(0);
    expect(screen.getByText(labels.detail.trips.receiptNote)).toBeVisible();

    expect(container.querySelector("[data-statement-total]")).toHaveTextContent(
      "$2,050",
    );
    const cancelledNote = container.querySelector(
      "[data-statement-cancelled-note]",
    );
    expect(cancelledNote).toHaveTextContent("$120");
    expect(cancelledNote).toHaveTextContent("1");
    expect(
      screen.getByText(labels.detail.totals.settlementValue),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: labels.detail.trips.heading,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: labels.detail.totals.heading,
      }),
    ).toBeVisible();

    const letterhead = container.querySelector(
      "[data-expense-letterhead]",
    ) as HTMLElement;
    expect(letterhead.className).toContain("hidden");
    expect(letterhead.className).toContain("print:flex");
    expect(
      (container.querySelector("[data-statement-table]") as HTMLElement)
        .className,
    ).toContain("print:block");
    expect(container).not.toHaveTextContent(
      /Pay now|Total due|Invoices?|INV-|EDS1454|3-day grace|\$29\.75|\$2500\.50/i,
    );
    expect(
      screen.queryByRole("button", { name: /Pay now|Cancel|Modify|Refund/i }),
    ).toBeNull();
  });

  it("renders the closed November statement with one trip and no cancelled disclosure", () => {
    const { container } = renderDetail({ id: "STM-2026-11" });

    expect(screen.getAllByText(labels.cycle.closed).length).toBeGreaterThan(0);
    expect(screen.queryByText(labels.cycle.current)).not.toBeInTheDocument();
    expect(
      container.querySelectorAll("[data-statement-trip-row]"),
    ).toHaveLength(1);
    expect(
      container.querySelectorAll("[data-statement-trip-card]"),
    ).toHaveLength(1);
    expect(screen.getAllByText("RCP-202611-0011").length).toBeGreaterThan(0);
    expect(screen.getAllByText("MSR-20261125-0011").length).toBeGreaterThan(0);
    expect(container.querySelector("[data-statement-total]")).toHaveTextContent(
      "$140",
    );
    expect(
      container.querySelector("[data-statement-cancelled-note]"),
    ).toBeNull();
  });

  it("invokes the browser print dialog without URL history or storage writes", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    renderDetail();

    fireEvent.click(screen.getByRole("button", { name: labels.detail.print }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("renders the immediate restricted state for employees without financial, tax or trip data", () => {
    const { container } = renderDetail({ role: "employee" });

    expect(
      container.querySelector("[data-expenses-restricted]"),
    ).not.toBeNull();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: labels.restricted.title,
      }),
    ).toBeVisible();
    expect(screen.getByText(labels.restricted.description)).toBeVisible();
    expect(screen.getByText(labels.restricted.note)).toBeVisible();
    expect(
      screen.getByRole("link", { name: labels.restricted.backToOverview }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      screen.getByRole("link", { name: labels.restricted.viewTrips }),
    ).toHaveAttribute("href", "/dashboard/trips");

    expect(container).not.toHaveTextContent("$2,050");
    expect(container).not.toHaveTextContent("123-456-789");
    expect(container).not.toHaveTextContent("Nadia Rashed");
    expect(container).not.toHaveTextContent("RCP-");
    expect(container).not.toHaveTextContent("STM-2026-12");
    expect(container.querySelector("[data-statement-trip-row]")).toBeNull();
    expect(container.querySelector("[data-statement-total]")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.detail.print }),
    ).toBeNull();
  });

  it("switches immediately between admin detail and restricted state", () => {
    const { container } = renderDetail({ withRoleHarness: true });

    expect(container).toHaveTextContent("$2,050");
    expect(container.querySelector("[data-statement-table]")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Switch to employee" }));
    expect(
      container.querySelector("[data-expenses-restricted]"),
    ).not.toBeNull();
    expect(container).not.toHaveTextContent("$2,050");
    expect(container).not.toHaveTextContent("123-456-789");
    expect(container.querySelector("[data-statement-total]")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Switch to admin" }));
    expect(container).toHaveTextContent("$2,050");
    expect(container.querySelector("[data-statement-total]")).not.toBeNull();
  });

  it("renders loading, error and empty detail states", () => {
    const loadingView = renderDetail({ data: { status: "loading" } });
    expect(screen.getByRole("status")).toHaveTextContent(labels.detail.loading);
    expect(
      loadingView.container.querySelector("[aria-busy='true']"),
    ).not.toBeNull();
    expect(
      loadingView.container.querySelectorAll("[data-statement-trip-row]"),
    ).toHaveLength(0);
    expect(
      screen.queryByRole("button", { name: labels.detail.print }),
    ).toBeNull();
    loadingView.unmount();

    const errorView = renderDetail({ data: { status: "error" } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      labels.detail.errorTitle,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      labels.detail.errorDescription,
    );
    expect(
      screen.queryByRole("button", { name: labels.detail.print }),
    ).toBeNull();
    errorView.unmount();

    const emptyView = renderDetail({
      data: { status: "ready", statement: null },
    });
    expect(
      screen.getByRole("heading", { level: 1, name: labels.detail.title }),
    ).toBeVisible();
    expect(screen.getByText(labels.detail.emptyTitle)).toBeVisible();
    expect(screen.getByText(labels.detail.emptyDescription)).toBeVisible();
    expect(
      screen.getByRole("link", { name: labels.detail.backToStatements }),
    ).toHaveAttribute("href", "/dashboard/expenses");
    expect(
      screen.queryByRole("button", { name: labels.detail.print }),
    ).toBeNull();
    expect(
      emptyView.container.querySelectorAll("[data-statement-trip-row]"),
    ).toHaveLength(0);
  });
});
