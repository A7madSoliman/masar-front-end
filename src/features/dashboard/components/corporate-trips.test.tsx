// @vitest-environment jsdom

import { useState, type ReactNode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { TRIPS } from "../model/fixtures";
import { CorporateTrips, type TripsData } from "./corporate-trips";
import { CorporateWorkspaceProvider } from "./workspace-context";

const labels = en.dashboard.trips;

const previousFocus = new WeakMap<HTMLDialogElement, HTMLElement | null>();
let lastExternalFocus: HTMLElement | null = null;

const handleFocusIn = (event: FocusEvent) => {
  const target = event.target;
  if (target instanceof HTMLElement && !target.closest("dialog")) {
    lastExternalFocus = target;
  }
};

beforeEach(() => {
  document.addEventListener("focusin", handleFocusIn);
  HTMLDialogElement.prototype.showModal = function () {
    if (this.open) return;
    previousFocus.set(this, lastExternalFocus);
    this.open = true;
    this.querySelector<HTMLElement>("button, input, select")?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    const previous = previousFocus.get(this);
    previousFocus.delete(this);
    if (previous?.isConnected) previous.focus();
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  document.removeEventListener("focusin", handleFocusIn);
  lastExternalFocus = null;
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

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

function renderTrips({
  role = "admin",
  data,
  withRoleHarness = false,
}: {
  role?: "admin" | "employee";
  data?: TripsData;
  withRoleHarness?: boolean;
} = {}) {
  if (withRoleHarness) {
    return render(
      <RoleHarness initialRole={role}>
        <CorporateTrips labels={labels} locale="en" data={data} />
      </RoleHarness>,
    );
  }
  return render(
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <CorporateTrips labels={labels} locale="en" data={data} />
    </CorporateWorkspaceProvider>,
  );
}

function findRow(container: HTMLElement, reference: string) {
  return Array.from(container.querySelectorAll("[data-trip-row]")).find((row) =>
    row.textContent?.includes(reference),
  ) as HTMLElement;
}

function openDetails(container: HTMLElement, reference: string) {
  const row = findRow(container, reference);
  const trigger = within(row).getByRole("button", {
    name: labels.table.detailsFor.replace("{reference}", reference),
  });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

describe("CorporateTrips", () => {
  it("renders the admin December trips with a live count and accessible rows", () => {
    const { container } = renderTrips();

    expect(
      screen.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
      "10",
    );
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(10);
    expect(container.querySelectorAll("[data-trip-card]")).toHaveLength(10);
    expect(
      container.querySelectorAll("[data-trip-details-trigger]"),
    ).toHaveLength(20);
    expect(screen.getAllByText("MSR-20261222-0010")[0]).toHaveAttribute(
      "dir",
      "ltr",
    );
    expect(screen.getAllByText("Booked by Omar Farouk").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByRole("searchbox", { name: labels.filters.search }),
    ).toHaveAttribute("type", "search");
  });

  it("inflects singular and plural result counts in English and French", () => {
    const oneTrip = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateTrips
          labels={en.dashboard.trips}
          locale="en"
          data={{ status: "ready", trips: [TRIPS[0]!] }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      oneTrip.container.querySelector("[data-trip-count]"),
    ).toHaveAttribute("aria-label", "Showing 1 trip");
    oneTrip.unmount();

    const pluralTrips = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateTrips
          labels={en.dashboard.trips}
          locale="en"
          data={{ status: "ready", trips: TRIPS.slice(0, 2) }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      pluralTrips.container.querySelector("[data-trip-count]"),
    ).toHaveAttribute("aria-label", "Showing 2 trips");
    pluralTrips.unmount();

    const frenchOneTrip = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateTrips
          labels={fr.dashboard.trips}
          locale="fr"
          data={{ status: "ready", trips: [TRIPS[0]!] }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      frenchOneTrip.container.querySelector("[data-trip-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 1 trajet");
    frenchOneTrip.unmount();

    const frenchPlural = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateTrips
          labels={fr.dashboard.trips}
          locale="fr"
          data={{ status: "ready", trips: TRIPS.slice(0, 2) }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      frenchPlural.container.querySelector("[data-trip-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 2 trajets");
  });

  it("scopes employees to their own requested trips and title", () => {
    const { container } = renderTrips({ role: "employee" });

    expect(
      screen.getByRole("heading", { level: 1, name: labels.employeeTitle }),
    ).toBeVisible();
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("3");
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(3);
    expect(screen.queryByText("Layla Mansour")).not.toBeInTheDocument();
    expect(screen.getAllByText("Nadia Rashed").length).toBeGreaterThan(0);
  });

  it("filters by booking month, lifecycle status and resets filters", () => {
    const { container } = renderTrips();

    const month =
      container.querySelector<HTMLSelectElement>("[data-trip-month]")!;
    const status = container.querySelector<HTMLSelectElement>(
      "[data-trip-status-filter]",
    )!;

    fireEvent.change(month, { target: { value: "2026-11" } });
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("1");
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(1);
    expect(container).toHaveTextContent("MSR-20261125-0011");

    fireEvent.change(month, { target: { value: "all" } });
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
      "11",
    );

    fireEvent.change(month, { target: { value: "2026-12" } });
    fireEvent.change(status, { target: { value: "cancelled" } });
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("1");
    expect(container).toHaveTextContent("MSR-20261208-0003");

    fireEvent.click(screen.getByRole("button", { name: labels.filters.reset }));
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
      "10",
    );
    expect(month).toHaveValue("2026-12");
    expect(status).toHaveValue("all");
  });

  it("searches in memory and offers a one-click reset when nothing matches", () => {
    const { container } = renderTrips();
    const search = screen.getByRole("searchbox", {
      name: labels.filters.search,
    });

    fireEvent.change(search, { target: { value: "nadia" } });
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("2");
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(2);

    fireEvent.change(search, { target: { value: "no-such-trip" } });
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("0");
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(0);
    expect(screen.getByText(labels.noMatchesTitle)).toBeVisible();
    expect(screen.getByText(labels.noMatchesDescription)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: labels.filters.reset }));
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
      "10",
    );
    expect(search).toHaveValue("");
  });

  it("renders the no-trips empty state without filter controls", () => {
    const { container } = renderTrips({
      data: { status: "ready", trips: [] },
    });

    expect(screen.getByText(labels.emptyTitle)).toBeVisible();
    expect(screen.getByText(labels.emptyDescription)).toBeVisible();
    expect(container.querySelector("[data-trip-month]")).toBeNull();
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("0");
  });

  it("renders loading skeletons and a status message", () => {
    const { container } = renderTrips({ data: { status: "loading" } });

    expect(screen.getByRole("status")).toHaveTextContent(labels.loading);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(0);
  });

  it("renders the error state with an alert", () => {
    renderTrips({ data: { status: "error" } });

    expect(screen.getByRole("alert")).toHaveTextContent(labels.errorTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(
      labels.errorDescription,
    );
  });

  it("opens an accessible trip detail dialog with policy-honest fields and restores focus", () => {
    const { container } = renderTrips();
    const trigger = openDetails(container, "MSR-20261218-0007");

    const dialog = screen.getByRole("dialog", { name: labels.detail.title });
    expect(dialog).toHaveAttribute("open");
    expect(dialog.contains(document.activeElement)).toBe(true);

    expect(within(dialog).getByText("MSR-20261218-0007")).toBeVisible();
    expect(within(dialog).getByText("RCP-202612-0007")).toBeVisible();
    expect(within(dialog).getByText(labels.paymentStatus.paid)).toBeVisible();
    expect(within(dialog).getByText(labels.status.booked)).toBeVisible();
    expect(within(dialog).getByText("Jean-Marc Dubois")).toBeVisible();
    expect(within(dialog).getByText("Omar Farouk")).toBeVisible();
    expect(
      within(dialog).getByText(labels.detail.bookedForSomeoneElse),
    ).toBeVisible();
    expect(within(dialog).getByText("Point to point")).toBeVisible();
    expect(within(dialog).getByText("Executive Sedan")).toBeVisible();
    expect(within(dialog).getByText("Mercedes-Benz E-Class")).toBeVisible();
    expect(within(dialog).getAllByText(/Dec 18, 2026/).length).toBeGreaterThan(
      0,
    );
    expect(within(dialog).getAllByText(/08:00/).length).toBeGreaterThan(0);
    expect(within(dialog).getByText("$150")).toBeVisible();
    expect(
      within(dialog).queryByRole("button", {
        name: /Cancel|Modify|Refund/i,
      }),
    ).toBeNull();

    fireEvent.click(
      within(dialog).getByRole("button", { name: labels.detail.close }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes on the native close request and restores focus", () => {
    const { container } = renderTrips();
    const trigger = openDetails(container, "MSR-20261202-0001");

    const dialog = screen.getByRole("dialog", {
      name: labels.detail.title,
    }) as HTMLDialogElement;
    act(() => {
      dialog.close();
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("auto-closes and clears selection when switching to a role without access", () => {
    const { container } = renderTrips({ withRoleHarness: true });
    openDetails(container, "MSR-20261222-0010");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");

    fireEvent.click(screen.getByRole("button", { name: "Switch to employee" }));

    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent("3");
    expect(
      screen.getByRole("heading", { level: 1, name: labels.employeeTitle }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Switch to admin" }));
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
      "10",
    );
  });

  it("auto-closes and clears selection when filters remove the open trip", () => {
    const { container } = renderTrips();
    openDetails(container, "MSR-20261218-0007");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");

    const search = screen.getByRole("searchbox", {
      name: labels.filters.search,
    });
    fireEvent.change(search, { target: { value: "nadia" } });

    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: labels.filters.reset }));
    expect(document.querySelector("dialog[open]")).toBeNull();
  });

  it("never writes URL history or Web Storage during filtering and detail use", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { container } = renderTrips();

    fireEvent.change(container.querySelector("[data-trip-month]")!, {
      target: { value: "2026-11" },
    });
    fireEvent.change(
      screen.getByRole("searchbox", { name: labels.filters.search }),
      { target: { value: "omar" } },
    );
    openDetails(container, "MSR-20261125-0011");
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: labels.detail.close,
      }),
    );

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
