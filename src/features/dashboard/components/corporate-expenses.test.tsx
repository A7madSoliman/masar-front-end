// @vitest-environment jsdom

import { useState, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { TRIPS } from "../model/fixtures";
import { CorporateExpenses, type ExpensesData } from "./corporate-expenses";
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

function renderExpenses({
  role = "admin",
  data,
  withRoleHarness = false,
}: {
  role?: "admin" | "employee";
  data?: ExpensesData;
  withRoleHarness?: boolean;
} = {}) {
  if (withRoleHarness) {
    return render(
      <RoleHarness initialRole={role}>
        <CorporateExpenses labels={labels} locale="en" data={data} />
      </RoleHarness>,
    );
  }
  return render(
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <CorporateExpenses labels={labels} locale="en" data={data} />
    </CorporateWorkspaceProvider>,
  );
}

describe("CorporateExpenses", () => {
  it("renders the latest statement hero, two statements and reconciled paid totals for admins", () => {
    const { container } = renderExpenses();

    expect(
      screen.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();

    const hero = container.querySelector("[data-expense-hero]") as HTMLElement;
    expect(hero).not.toBeNull();
    expect(within(hero).getByText(labels.hero.latest)).toBeVisible();
    expect(hero).toHaveTextContent("$2,050");
    expect(hero).toHaveTextContent("STM-2026-12");
    expect(hero).toHaveTextContent("December 1");
    expect(within(hero).getByText(labels.paymentStatus.paid)).toBeVisible();
    expect(within(hero).getByText(labels.cycle.current)).toBeVisible();
    expect(within(hero).getByText(labels.hero.prepaidNote)).toBeVisible();
    expect(hero).toHaveTextContent("$120");
    expect(
      within(hero).getByRole("link", { name: labels.hero.viewStatement }),
    ).toHaveAttribute("href", "/dashboard/expenses/STM-2026-12");
    expect(
      screen.getByRole("link", { name: labels.hero.viewAllTrips }),
    ).toHaveAttribute("href", "/dashboard/trips");

    expect(
      screen.getByRole("heading", { level: 2, name: labels.statementsTitle }),
    ).toBeVisible();
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "2",
    );
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(2);
    expect(container.querySelectorAll("[data-statement-card]")).toHaveLength(2);
    expect(container).toHaveTextContent("STM-2026-12");
    expect(container).toHaveTextContent("STM-2026-11");
    expect(container).toHaveTextContent("$2,050");
    expect(container).toHaveTextContent("$140");
    expect(container).toHaveTextContent(labels.cycle.closed);
    expect(container).toHaveTextContent(labels.paymentStatus.paid);
    expect(container.querySelector("[data-expense-period]")).toHaveValue("all");
    expect(
      screen.getByRole("searchbox", { name: labels.filters.search }),
    ).toHaveAttribute("type", "search");
    expect(container).not.toHaveTextContent(
      /Pay now|Total due|Invoices?|INV-|EDS1454|3-day grace|\$29\.75|\$2500\.50/i,
    );
  });

  it("inflects singular and plural result counts in English and French", () => {
    const novemberTrips = TRIPS.filter((trip) =>
      trip.bookedAt.startsWith("2026-11"),
    );
    expect(novemberTrips.length).toBeGreaterThan(0);

    const enSingular = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateExpenses
          labels={en.dashboard.expenses}
          locale="en"
          data={{ status: "ready", trips: novemberTrips }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      enSingular.container.querySelector("[data-statement-count]"),
    ).toHaveAttribute("aria-label", "Showing 1 statement");
    enSingular.unmount();

    const frSingular = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateExpenses
          labels={fr.dashboard.expenses}
          locale="fr"
          data={{ status: "ready", trips: novemberTrips }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      frSingular.container.querySelector("[data-statement-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 1 relevé");
    frSingular.unmount();

    const enPlural = renderExpenses();
    expect(
      enPlural.container.querySelector("[data-statement-count]"),
    ).toHaveAttribute("aria-label", "Showing 2 statements");
    enPlural.unmount();

    const frPlural = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateExpenses
          labels={fr.dashboard.expenses}
          locale="fr"
          data={{ status: "ready", trips: TRIPS }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      frPlural.container.querySelector("[data-statement-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 2 relevés");
  });

  it("filters by period and in-memory search with reset and no URL or storage writes", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { container } = renderExpenses();

    const period = container.querySelector<HTMLSelectElement>(
      "[data-expense-period]",
    )!;
    fireEvent.change(period, { target: { value: "2026-11" } });
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "1",
    );
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(1);
    expect(container.querySelectorAll("[data-statement-card]")).toHaveLength(1);
    expect(container).toHaveTextContent("STM-2026-11");

    fireEvent.click(screen.getByRole("button", { name: labels.filters.reset }));
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "2",
    );
    expect(period).toHaveValue("all");

    const search = screen.getByRole("searchbox", {
      name: labels.filters.search,
    });
    fireEvent.change(search, { target: { value: "stm-2026-12" } });
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "1",
    );
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(1);
    expect(container).toHaveTextContent("STM-2026-12");

    fireEvent.change(search, { target: { value: "november" } });
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "1",
    );
    expect(container).toHaveTextContent("STM-2026-11");

    fireEvent.change(search, { target: { value: "no-such-statement" } });
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "0",
    );
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(0);
    expect(screen.getByText(labels.noMatchesTitle)).toBeVisible();
    expect(screen.getByText(labels.noMatchesDescription)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: labels.filters.reset }));
    expect(container.querySelector("[data-statement-count]")).toHaveTextContent(
      "2",
    );
    expect(search).toHaveValue("");
    expect(period).toHaveValue("all");

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("renders an immediate restricted state without financial, tax or trip data for employees", () => {
    const { container } = renderExpenses({ role: "employee" });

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
    expect(container).not.toHaveTextContent("STM-2026-12");
    expect(container.querySelector("[data-expense-hero]")).toBeNull();
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(0);
    expect(container.querySelector("[data-expense-period]")).toBeNull();
  });

  it("switches immediately between admin data and the restricted state", () => {
    const { container } = renderExpenses({ withRoleHarness: true });

    expect(container.querySelector("[data-expense-hero]")).not.toBeNull();
    expect(container).toHaveTextContent("$2,050");

    fireEvent.click(screen.getByRole("button", { name: "Switch to employee" }));
    expect(
      container.querySelector("[data-expenses-restricted]"),
    ).not.toBeNull();
    expect(container).not.toHaveTextContent("$2,050");
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Switch to admin" }));
    expect(container.querySelector("[data-expense-hero]")).not.toBeNull();
    expect(container).toHaveTextContent("$2,050");
    expect(container.querySelectorAll("[data-statement-row]")).toHaveLength(2);
  });

  it("renders loading skeletons, error alerts and the empty state", () => {
    const loadingView = renderExpenses({ data: { status: "loading" } });
    expect(
      screen.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(labels.loading);
    expect(
      loadingView.container.querySelector("[aria-busy='true']"),
    ).not.toBeNull();
    expect(
      loadingView.container.querySelectorAll("[data-statement-row]"),
    ).toHaveLength(0);
    loadingView.unmount();

    const errorView = renderExpenses({ data: { status: "error" } });
    expect(screen.getByRole("alert")).toHaveTextContent(labels.errorTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(
      labels.errorDescription,
    );
    expect(
      errorView.container.querySelectorAll("[data-statement-row]"),
    ).toHaveLength(0);
    errorView.unmount();

    const emptyView = renderExpenses({
      data: { status: "ready", trips: [] },
    });
    expect(screen.getByText(labels.emptyTitle)).toBeVisible();
    expect(screen.getByText(labels.emptyDescription)).toBeVisible();
    expect(emptyView.container.querySelector("[data-expense-hero]")).toBeNull();
    expect(
      emptyView.container.querySelector("[data-statement-count]"),
    ).toHaveTextContent("0");
    expect(
      emptyView.container.querySelector("[data-expense-period]"),
    ).toBeNull();
  });
});
