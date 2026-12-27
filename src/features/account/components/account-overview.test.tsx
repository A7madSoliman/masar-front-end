// @vitest-environment jsdom

import type * as BookingModule from "@/features/booking";
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { ApiClientError } from "@/lib/api/client";
import type { PersonalProfile } from "../model/profile";
import { AccountOverview, type AccountOverviewData } from "./account-overview";
import { AccountProfileProvider } from "./account-profile-context";

const {
  mockClearBookingHandoff,
  mockGetAccountOverview,
  mockReplace,
  mockRouter,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockClearBookingHandoff: vi.fn(),
    mockGetAccountOverview: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
  };
});

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return { ...actual, clearBookingHandoff: mockClearBookingHandoff };
});

vi.mock("@/lib/api/account", () => ({
  getAccountOverview: mockGetAccountOverview,
  getAccountProfile: vi.fn(),
  updateAccountProfile: vi.fn(),
}));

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
  useRouter: () => mockRouter,
}));

const labels = en.account;
const copy = labels.overview;

const TEST_PROFILE: PersonalProfile = {
  id: "usr_test",
  fullName: "Nour Hassan",
  phone: "+201001234567",
  email: "nour.hassan@example.com",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  hasPassword: true,
  googleLinked: false,
  signInMethods: [
    { id: "email-password", linked: true },
    { id: "google", linked: false },
  ],
  memberships: [],
};

const API_BOOKING = {
  id: "trip_1001",
  reference: "MSR-20261228-1001",
  receiptReference: "RCP-202612-1001",
  status: "booked" as const,
  paymentStatus: "paid" as const,
  service: "pointToPoint" as const,
  timing: "scheduled" as const,
  pickupLocation: "Cairo International Airport",
  dropoffLocation: "Four Seasons Nile Plaza, Garden City",
  hours: null,
  scheduledAt: "2026-12-28T14:30:00.000Z",
  bookedAt: "2026-12-20T09:15:00.000Z",
  vehicleClassSlug: "executive-sedan",
  vehicleClassName: "Executive Sedan",
  vehicleModel: "Mercedes-Benz E-Class",
  pricingKind: "customQuote" as const,
  packageId: null,
  fareCents: 18000,
  currency: "USD",
  contactName: "Nour Hassan",
  contactEmail: "nour.hassan@example.com",
  contactPhone: "+201001234567",
  passengerName: "Nour Hassan",
  passengerPhone: null,
  isAirportPickup: true,
  flightNumber: "MS985",
  receipt: {
    id: "rcp_1001",
    receiptReference: "RCP-202612-1001",
    amountCents: 18000,
    currency: "USD",
    issuedAt: "2026-12-20T09:15:00.000Z",
  },
};

beforeEach(() => {
  mockClearBookingHandoff.mockClear();
  mockGetAccountOverview.mockReset();
  mockReplace.mockClear();
});

function renderOverview(data?: AccountOverviewData) {
  return render(
    <AccountProfileProvider initialProfile={TEST_PROFILE}>
      <AccountOverview labels={labels} locale="en" data={data} />
    </AccountProfileProvider>,
  );
}

function kpi(container: HTMLElement, key: string) {
  return container.querySelector(`[data-account-kpi-value="${key}"]`)
    ?.textContent;
}

describe("AccountOverview", () => {
  it("fetches GET /api/v1/account/overview and renders server-computed KPIs without recomputing", async () => {
    // Deliberately return summary totals larger than recentBookings.length
    // to prove KPIs come directly from server-computed summary.
    mockGetAccountOverview.mockResolvedValueOnce({
      summary: {
        totalBookings: 14,
        upcomingBookings: 4,
        completedBookings: 9,
        cancelledBookings: 1,
      },
      nextUpcomingBooking: API_BOOKING,
      recentBookings: [API_BOOKING],
    });

    const { container } = renderOverview();

    await waitFor(() => {
      expect(kpi(container, "total")).toBe("14");
    });

    expect(kpi(container, "upcoming")).toBe("4");
    expect(kpi(container, "completed")).toBe("9");
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("Nour Hassan");
    expect(
      container.querySelector("[data-account-identity-note]"),
    ).toHaveTextContent("nour.hassan@example.com");
    expect(container.querySelector("[data-account-preview-note]")).toBeNull();
    expect(
      container.querySelector("[data-upcoming-trip-reference]"),
    ).toHaveTextContent("MSR-20261228-1001");
    expect(
      container.querySelectorAll("[data-recent-booking-row]"),
    ).toHaveLength(1);

    fireEvent.click(
      container.querySelector("[data-account-book-trip]") as HTMLElement,
    );
    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);
  });

  it("renders empty states cleanly when server returns zero bookings", () => {
    const { container } = renderOverview({
      status: "ready",
      summary: {
        totalBookings: 0,
        upcomingBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
      },
      nextUpcomingBooking: null,
      recentBookings: [],
    });

    expect(kpi(container, "total")).toBe("0");
    expect(kpi(container, "upcoming")).toBe("0");
    expect(kpi(container, "completed")).toBe("0");
    expect(
      container.querySelector("[data-upcoming-trip-none]"),
    ).toHaveTextContent(copy.nextTrip.noneTitle);
    expect(
      container.querySelector("[data-account-empty='recent']"),
    ).toHaveTextContent(copy.emptyTitle);
  });

  it("renders loading skeletons, retryable error alert, and redirects on 401", async () => {
    const loadingView = renderOverview({ status: "loading" });
    expect(screen.getByRole("status")).toHaveTextContent(copy.loading);
    loadingView.unmount();

    mockGetAccountOverview
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({
        summary: {
          totalBookings: 1,
          upcomingBookings: 1,
          completedBookings: 0,
          cancelledBookings: 0,
        },
        nextUpcomingBooking: API_BOOKING,
        recentBookings: [API_BOOKING],
      });

    const retryView = renderOverview();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(copy.errorTitle);
    });
    fireEvent.click(
      retryView.container.querySelector(
        "[data-account-overview-retry]",
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(kpi(retryView.container, "total")).toBe("1");
    });
    retryView.unmount();

    mockGetAccountOverview.mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 401,
        code: "UNAUTHORIZED",
        message: "Authentication required",
      }),
    );
    renderOverview();
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });
});
