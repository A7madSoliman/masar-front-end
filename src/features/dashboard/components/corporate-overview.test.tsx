// @vitest-environment jsdom

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { CorporateOverview, type OverviewData } from "./corporate-overview";
import { CorporateWorkspaceProvider } from "./workspace-context";
import type { CorporateRole } from "../model/types";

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

function renderOverview(role: CorporateRole = "admin", data?: OverviewData) {
  return render(
    <CorporateWorkspaceProvider
      initialMemberships={[
        {
          memberId: "33333333-3333-4333-8333-333333333333",
          organizationId: "11111111-1111-4111-8111-111111111111",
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

describe("CorporateOverview", () => {
  it("shows four organization KPIs and every organization trip to admins", () => {
    const { container } = renderOverview("admin");

    expect(container.querySelectorAll("[data-kpi-card]")).toHaveLength(4);
    expect(container.querySelector("[data-kpi-card='spend']")).not.toBeNull();
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(10);
    expect(
      screen.getByText(en.dashboard.overview.kpi.paidOnline),
    ).toBeVisible();
    expect(screen.getAllByText("Booked by Omar Farouk").length).toBeGreaterThan(
      0,
    );
  });

  it("scopes employees to three personal KPIs and their own requested trips", () => {
    const { container } = renderOverview("employee");

    expect(container.querySelectorAll("[data-kpi-card]")).toHaveLength(3);
    expect(container.querySelector("[data-kpi-card='spend']")).toBeNull();
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(3);
    expect(screen.queryByText("Layla Mansour")).not.toBeInTheDocument();
    expect(screen.getAllByText("Nadia Rashed").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Booked by Omar Farouk").length).toBeGreaterThan(
      0,
    );
  });

  it("renders the loading state with skeletons and a status message", () => {
    const { container } = renderOverview("admin", { status: "loading" });

    expect(container.querySelectorAll("[data-kpi-card]")).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent(
      en.dashboard.overview.loading,
    );
    expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(0);
  });

  it("renders the empty state when the scoped organization has no trips", () => {
    renderOverview("admin", { status: "ready", trips: [] });

    expect(screen.getByText(en.dashboard.overview.emptyTitle)).toBeVisible();
    expect(
      screen.getByText(en.dashboard.overview.emptyDescription),
    ).toBeVisible();
  });

  it("renders the error state with an alert", () => {
    renderOverview("admin", { status: "error" });

    expect(screen.getByRole("alert")).toHaveTextContent(
      en.dashboard.overview.errorTitle,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.dashboard.overview.errorDescription,
    );
  });

  it("links recent trips to the live corporate trips page", () => {
    renderOverview("admin");

    const viewAll = screen.getByRole("link", {
      name: en.dashboard.overview.viewAllTrips,
    });
    expect(viewAll).toHaveAttribute("href", "/dashboard/trips");
    expect(viewAll).not.toHaveAttribute("aria-disabled");
  });
});
