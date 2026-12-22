// @vitest-environment jsdom

import type * as BookingModule from "@/features/booking";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { AccountOverview, type AccountOverviewData } from "./account-overview";
import {
  AccountProfileProvider,
  useAccountProfile,
} from "./account-profile-context";

const { mockClearBookingHandoff } = vi.hoisted(() => ({
  mockClearBookingHandoff: vi.fn(),
}));

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return { ...actual, clearBookingHandoff: mockClearBookingHandoff };
});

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

const labels = en.account;
const copy = labels.overview;

beforeEach(() => {
  mockClearBookingHandoff.mockClear();
});

function renderOverview(data?: AccountOverviewData) {
  return render(
    <AccountProfileProvider>
      <AccountOverview labels={labels} locale="en" data={data} />
    </AccountProfileProvider>,
  );
}

function ProfileNameUpdater() {
  const { updateProfile } = useAccountProfile();
  return (
    <button
      type="button"
      onClick={() =>
        updateProfile({ fullName: "Nour Hassan", phone: "+20 100 123 4567" })
      }
    >
      Update profile
    </button>
  );
}

function kpi(container: HTMLElement, key: string) {
  return container.querySelector(`[data-account-kpi-value="${key}"]`)
    ?.textContent;
}

describe("AccountOverview", () => {
  it("renders the personal header, live KPIs, next upcoming trip, recent bookings and quick links", () => {
    const { container } = renderOverview();

    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(screen.getByText(copy.eyebrow)).toBeVisible();
    expect(screen.getByText(copy.description)).toBeVisible();
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("Tarek El-Masry");
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("tarek.elmasry@example.com");
    expect(
      container.querySelector("[data-account-preview-note]"),
    ).toHaveTextContent(copy.simulationNote);
    expect(container).not.toHaveTextContent(/Nukhba|Nadia Rashed/);

    expect(container.querySelectorAll("[data-account-kpi]")).toHaveLength(3);
    expect(kpi(container, "total")).toBe("6");
    expect(kpi(container, "upcoming")).toBe("3");
    expect(kpi(container, "completed")).toBe("2");

    const upcoming = container.querySelector(
      "[data-upcoming-trip]",
    ) as HTMLElement;
    expect(upcoming).not.toBeNull();
    expect(upcoming).toHaveTextContent(copy.nextTrip.eyebrow);
    expect(
      upcoming.querySelector("[data-upcoming-trip-reference]"),
    ).toHaveTextContent("MSR-20261228-1001");
    expect(upcoming).toHaveTextContent("Cairo International Airport");
    expect(upcoming).toHaveTextContent("Four Seasons Nile Plaza, Garden City");
    expect(upcoming).toHaveTextContent("Mercedes-Benz E-Class");
    expect(upcoming).toHaveTextContent("Executive Sedan");
    expect(upcoming).toHaveTextContent(labels.status.booked);
    expect(upcoming).toHaveTextContent(labels.paymentStatus.paid);
    expect(upcoming.querySelector("[data-upcoming-trip-link]")).toHaveAttribute(
      "href",
      "/account/bookings",
    );

    expect(
      container.querySelectorAll("[data-recent-booking-row]"),
    ).toHaveLength(3);
    expect(
      container.querySelectorAll("[data-recent-booking-card]"),
    ).toHaveLength(3);
    const recent = container.querySelector(
      "[data-recent-bookings]",
    ) as HTMLElement;
    expect(recent).toHaveTextContent("MSR-20261228-1001");
    expect(recent).toHaveTextContent("MSR-20261222-1003");
    expect(recent).toHaveTextContent("MSR-20270103-1002");
    expect(recent).not.toHaveTextContent("MSR-20261205-1006");
    expect(
      container.querySelector("[data-account-view-all-bookings]"),
    ).toHaveAttribute("href", "/account/bookings");

    const bookTrip = container.querySelector(
      "[data-account-book-trip]",
    ) as HTMLElement;
    expect(bookTrip).toHaveAttribute("href", "/booking");
    fireEvent.click(bookTrip);
    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);

    const profileLink = container.querySelector(
      "[data-account-profile-link]",
    ) as HTMLElement;
    expect(profileLink).toHaveAttribute("href", "/account/profile");
    expect(profileLink).toHaveTextContent(copy.quickLinks.profile);
    expect(profileLink).toHaveTextContent(copy.quickLinks.profileDescription);
    expect(profileLink).toHaveTextContent(copy.quickLinks.profileAction);
    expect(profileLink).not.toHaveAttribute("aria-disabled");
    expect(container.querySelector("[data-account-profile-soon]")).toBeNull();
    expect(container).not.toHaveTextContent(/MASAR-011B|Soon/);
  });

  it("reflects updated profile names from the in-memory context", () => {
    const { container } = render(
      <AccountProfileProvider>
        <AccountOverview labels={labels} locale="en" />
        <ProfileNameUpdater />
      </AccountProfileProvider>,
    );

    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("Tarek El-Masry");
    fireEvent.click(screen.getByRole("button", { name: "Update profile" }));
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("Nour Hassan");
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).not.toHaveTextContent("Tarek El-Masry");
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("tarek.elmasry@example.com");
  });

  it("renders empty states without bookings while keeping the personal quick links", () => {
    const { container } = renderOverview({ status: "ready", bookings: [] });

    expect(kpi(container, "total")).toBe("0");
    expect(kpi(container, "upcoming")).toBe("0");
    expect(kpi(container, "completed")).toBe("0");
    expect(
      container.querySelector("[data-upcoming-trip-none]"),
    ).toHaveTextContent(copy.nextTrip.noneTitle);
    expect(
      container.querySelector("[data-upcoming-trip-none]"),
    ).toHaveTextContent(copy.nextTrip.noneDescription);
    expect(
      container.querySelector("[data-account-empty='recent']"),
    ).toHaveTextContent(copy.emptyTitle);
    expect(
      container.querySelectorAll("[data-recent-booking-row]"),
    ).toHaveLength(0);
    expect(
      container.querySelectorAll("[data-recent-booking-card]"),
    ).toHaveLength(0);
    expect(container.querySelector("[data-account-book-trip]")).toHaveAttribute(
      "href",
      "/booking",
    );
  });

  it("renders loading skeletons and error alerts", () => {
    const loadingView = renderOverview({ status: "loading" });
    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(copy.loading);
    expect(
      loadingView.container.querySelector("[aria-busy='true']"),
    ).not.toBeNull();
    expect(
      loadingView.container.querySelectorAll("[data-account-kpi]"),
    ).toHaveLength(0);
    loadingView.unmount();

    const errorView = renderOverview({ status: "error" });
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorDescription);
    expect(
      errorView.container.querySelectorAll("[data-account-kpi]"),
    ).toHaveLength(0);
  });

  it("never writes to URLs or Web Storage while rendering and clicking quick links", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { container } = renderOverview();

    fireEvent.click(
      container.querySelector("[data-account-book-trip]") as HTMLElement,
    );

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
