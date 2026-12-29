// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import type * as CorporateApiModule from "@/lib/api/corporate";
import type {
  CorporateTripApiDto,
  CorporateTripDetailApiDto,
} from "@/lib/api/corporate";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { CorporateTrips, type TripsData } from "./corporate-trips";
import { CorporateWorkspaceProvider } from "./workspace-context";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";
const labels = en.dashboard.trips;

const {
  mockListCorporateTrips,
  mockGetCorporateTripDetail,
  mockReplace,
  mockRouter,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockListCorporateTrips: vi.fn(),
    mockGetCorporateTripDetail: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
  };
});

vi.mock("@/lib/api/corporate", async (importOriginal) => {
  const actual = await importOriginal<typeof CorporateApiModule>();
  return {
    ...actual,
    listCorporateTrips: mockListCorporateTrips,
    getCorporateTripDetail: mockGetCorporateTripDetail,
  };
});

vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => mockRouter,
}));

function makeTripDto(
  overrides: Partial<CorporateTripApiDto> = {},
): CorporateTripApiDto {
  return {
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
    ...overrides,
  };
}

function makeDetailDto(
  overrides: Partial<CorporateTripDetailApiDto> = {},
): CorporateTripDetailApiDto {
  return {
    ...makeTripDto(),
    contactName: "Omar Farouk",
    contactEmail: "omar@nukhba.example",
    contactPhone: "+201001112200",
    receipt: {
      id: "44444444-4444-4444-8444-444444444444",
      receiptReference: "RCP-202612-0007",
      amountCents: 15000,
      currency: "USD",
      issuedAt: "2026-12-18T05:40:00.000Z",
    },
    ...overrides,
  };
}

const previousFocus = new WeakMap<HTMLDialogElement, HTMLElement | null>();
let lastExternalFocus: HTMLElement | null = null;

const handleFocusIn = (event: FocusEvent) => {
  const target = event.target;
  if (target instanceof HTMLElement && !target.closest("dialog")) {
    lastExternalFocus = target;
  }
};

beforeEach(() => {
  mockListCorporateTrips.mockReset();
  mockGetCorporateTripDetail.mockReset();
  mockReplace.mockReset();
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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderTrips({
  role = "admin",
  locale = "en",
  data,
}: {
  role?: "admin" | "employee";
  locale?: "en" | "fr";
  data?: TripsData;
} = {}) {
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
      <CorporateTrips
        labels={locale === "fr" ? fr.dashboard.trips : en.dashboard.trips}
        locale={locale}
        data={data}
      />
    </CorporateWorkspaceProvider>,
  );
}

describe("CorporateTrips", () => {
  it("loads live trips defaulting to month='all', renders pagination, and sends server filters", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    mockListCorporateTrips
      .mockResolvedValueOnce({
        trips: [makeTripDto()],
        availableMonths: ["2026-12", "2026-11"],
        pagination: { page: 1, limit: 10, total: 12, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        trips: [
          makeTripDto({ status: "cancelled", reference: "MSR-20261208-0003" }),
        ],
        availableMonths: ["2026-12", "2026-11"],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    const { container } = renderTrips();

    await waitFor(() => {
      expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
        "12",
      );
    });

    expect(mockListCorporateTrips).toHaveBeenCalledWith(
      {
        page: 1,
        limit: 10,
        month: "all",
        status: "all",
        search: "",
        sort: "bookedAt_desc",
        organizationId: undefined,
      },
      expect.any(AbortSignal),
    );
    expect(container.querySelector("[data-trip-month]")).toHaveValue("all");
    expect(
      container.querySelector("[data-workspace-pagination='trips']"),
    ).not.toBeNull();

    fireEvent.change(container.querySelector("[data-trip-status-filter]")!, {
      target: { value: "cancelled" },
    });

    await waitFor(() => {
      expect(mockListCorporateTrips).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "cancelled", page: 1 }),
        expect.any(AbortSignal),
      );
    });
    expect(setItem).not.toHaveBeenCalled();
  });

  it("debounces search input and distinguishes true empty org vs no-match filter state", async () => {
    mockListCorporateTrips
      .mockResolvedValueOnce({
        trips: [makeTripDto()],
        availableMonths: ["2026-12"],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        trips: [],
        availableMonths: ["2026-12"],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      });

    const { container } = renderTrips();
    await waitFor(() => {
      expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
        "1",
      );
    });

    fireEvent.change(container.querySelector("[data-trip-search]")!, {
      target: { value: "no-match" },
    });

    await waitFor(() => {
      expect(mockListCorporateTrips).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "no-match", page: 1 }),
        expect.any(AbortSignal),
      );
    });
    await waitFor(() => {
      expect(screen.getByText(labels.noMatchesTitle)).toBeVisible();
    });
    expect(container.querySelector("[data-trip-month]")).not.toBeNull();
  });

  it("opens live TripDetailDialog via GET /trips/:reference, handles 404 not-found and retry, and restores focus", async () => {
    mockListCorporateTrips.mockResolvedValueOnce({
      trips: [
        makeTripDto({
          dropoffLocation: null,
          receiptReference: null,
        }),
      ],
      availableMonths: ["2026-12"],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetCorporateTripDetail
      .mockRejectedValueOnce(new Error("transient"))
      .mockResolvedValueOnce({
        trip: makeDetailDto({
          dropoffLocation: null,
          receiptReference: "RCP-202612-0007",
        }),
      });

    const { container } = renderTrips();
    await waitFor(() => {
      expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(1);
    });

    const row = container.querySelector("[data-trip-row]") as HTMLElement;
    const trigger = within(row).getByRole("button", {
      name: labels.table.detailsFor.replace("{reference}", "MSR-20261218-0007"),
    });
    trigger.focus();
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(
        container.querySelector("[data-trip-detail-error]"),
      ).not.toBeNull();
    });

    fireEvent.click(container.querySelector("[data-trip-detail-retry]")!);

    await waitFor(() => {
      expect(screen.getByText("RCP-202612-0007")).toBeVisible();
    });
    const dialog = screen.getByRole("dialog", { name: labels.detail.title });
    expect(dialog).toHaveTextContent(labels.detail.bookedForSomeoneElse);
    expect(dialog).toHaveTextContent(labels.table.noDropoff);
    expect(dialog).toHaveTextContent("$150");

    fireEvent.click(container.querySelector("[data-trip-detail-close]")!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("shows localized not-found alert inside TripDetailDialog on 404 TRIP_NOT_FOUND", async () => {
    mockListCorporateTrips.mockResolvedValueOnce({
      trips: [makeTripDto()],
      availableMonths: ["2026-12"],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetCorporateTripDetail.mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 404,
        code: "TRIP_NOT_FOUND",
        message: "Corporate trip was not found",
      }),
    );

    const { container } = renderTrips();
    await waitFor(() => {
      expect(container.querySelectorAll("[data-trip-row]")).toHaveLength(1);
    });

    const row = container.querySelector("[data-trip-row]") as HTMLElement;
    fireEvent.click(
      within(row).getByRole("button", {
        name: labels.table.detailsFor.replace(
          "{reference}",
          "MSR-20261218-0007",
        ),
      }),
    );

    await waitFor(() => {
      expect(
        container.querySelector("[data-trip-detail-not-found]"),
      ).not.toBeNull();
    });
    expect(screen.getByText(labels.detail.notFoundTitle)).toBeVisible();
  });

  it("shows employee title and handles true empty org state without filter chrome", async () => {
    mockListCorporateTrips.mockResolvedValueOnce({
      trips: [],
      availableMonths: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    const { container } = renderTrips({ role: "employee" });
    await waitFor(() => {
      expect(screen.getByText(labels.emptyTitle)).toBeVisible();
    });
    expect(
      screen.getByRole("heading", { level: 1, name: labels.employeeTitle }),
    ).toBeVisible();
    expect(container.querySelector("[data-trip-month]")).toBeNull();
  });

  it("inflects singular and plural result counts in English and French", () => {
    const enOne = renderTrips({
      data: {
        status: "ready",
        trips: [],
        availableMonths: ["2026-12"],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(enOne.container.querySelector("[data-trip-count]")).toHaveAttribute(
      "aria-label",
      "Showing 1 trip",
    );
    enOne.unmount();

    const frOne = renderTrips({
      locale: "fr",
      data: {
        status: "ready",
        trips: [],
        availableMonths: ["2026-12"],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(frOne.container.querySelector("[data-trip-count]")).toHaveAttribute(
      "aria-label",
      "Affichage de 1 trajet",
    );
    frOne.unmount();
  });

  it("renders error alert with retry and recovers cleanly", async () => {
    mockListCorporateTrips
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce({
        trips: [makeTripDto()],
        availableMonths: ["2026-12"],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    const { container } = renderTrips();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(labels.errorTitle);
    });

    await act(async () => {
      fireEvent.click(container.querySelector("[data-corporate-trips-retry]")!);
    });

    await waitFor(() => {
      expect(container.querySelector("[data-trip-count]")).toHaveTextContent(
        "1",
      );
    });
  });
});
