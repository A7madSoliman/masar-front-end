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
import en from "../../../../messages/en.json";
import type {
  GetAccountBookingDetailResponse,
  PersonalBookingApiDto,
} from "@/lib/api/account";
import { AccountBookings, type AccountBookingsData } from "./account-bookings";
import type { PersonalBooking } from "../model/types";

const {
  mockListAccountBookings,
  mockGetAccountBookingDetail,
  mockReplace,
  mockRouter,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockListAccountBookings: vi.fn(),
    mockGetAccountBookingDetail: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
  };
});

vi.mock("@/lib/api/account", () => ({
  listAccountBookings: mockListAccountBookings,
  getAccountBookingDetail: mockGetAccountBookingDetail,
  MAX_ACCOUNT_SEARCH_LENGTH: 100,
}));

vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => mockRouter,
}));

const labels = en.account;
const copy = labels.bookings;

const previousFocus = new WeakMap<HTMLDialogElement, HTMLElement | null>();
let lastExternalFocus: HTMLElement | null = null;

const handleFocusIn = (event: FocusEvent) => {
  const target = event.target;
  if (target instanceof HTMLElement && !target.closest("dialog")) {
    lastExternalFocus = target;
  }
};

function makeBookingDto(
  overrides: Partial<PersonalBookingApiDto> = {},
): PersonalBookingApiDto {
  return {
    id: "trip_0003",
    reference: "MSR-20261222-1003",
    receiptReference: "RCP-202612-1003",
    status: "inProgress",
    paymentStatus: "paid",
    service: "hourly",
    timing: "scheduled",
    pickupLocation: "Heliopolis",
    dropoffLocation: "Cairo Festival City",
    hours: 4,
    scheduledAt: "2026-12-22T15:00:00.000Z",
    bookedAt: "2026-12-19T20:05:00.000Z",
    vehicleClassSlug: "executive-suv",
    vehicleClassName: "Executive SUV",
    vehicleModel: "Mercedes-Benz V-Class",
    pricingKind: "customQuote",
    packageId: null,
    fareCents: 24000,
    currency: "USD",
    contactName: "Nour Hassan",
    contactEmail: "nour@example.com",
    contactPhone: "+201001234567",
    passengerName: "Mona Hassan",
    passengerPhone: null,
    isAirportPickup: false,
    flightNumber: null,
    receipt: {
      id: "rcp_0003",
      receiptReference: "RCP-202612-1003",
      amountCents: 24000,
      currency: "USD",
      issuedAt: "2026-12-19T20:05:00.000Z",
    },
    ...overrides,
  };
}

function makeDetailResponse(
  dto: PersonalBookingApiDto,
): GetAccountBookingDetailResponse {
  return {
    booking: {
      ...dto,
      payment: {
        id: "pay_0003",
        status: "succeeded",
        paymentStatus: "paid",
        provider: "simulated",
        paidAt: dto.bookedAt,
        cardBrand: "visa",
        cardLast4: "4242",
      },
    },
    receipt: dto.receiptReference
      ? {
          id: "rcp_0003",
          receiptReference: dto.receiptReference,
          tripId: dto.id,
          paymentId: "pay_0003",
          amountCents: dto.fareCents,
          currency: dto.currency,
          issuedAt: dto.bookedAt,
          payment: {
            id: "pay_0003",
            status: "succeeded",
            paymentStatus: "paid",
            provider: "simulated",
            paidAt: dto.bookedAt,
            cardBrand: "visa",
            cardLast4: "4242",
          },
          trip: {
            id: dto.id,
            reference: dto.reference,
            status: dto.status,
            service: dto.service,
            timing: dto.timing,
            pickupLocation: dto.pickupLocation,
            dropoffLocation: dto.dropoffLocation,
            hours: dto.hours,
            scheduledAt: dto.scheduledAt,
            bookedAt: dto.bookedAt,
            vehicleClassSlug: dto.vehicleClassSlug,
            vehicleClassName: dto.vehicleClassName,
            vehicleModel: dto.vehicleModel,
            passengerName: dto.passengerName,
            contactName: dto.contactName,
            contactEmail: dto.contactEmail,
            contactPhone: dto.contactPhone,
            isAirportPickup: dto.isAirportPickup,
            flightNumber: dto.flightNumber,
          },
          snapshot: {
            tripReference: dto.reference,
            receiptReference: dto.receiptReference,
            scope: "personal",
            passengerName: dto.passengerName,
            contactName: dto.contactName,
            contactEmail: dto.contactEmail,
            contactPhone: dto.contactPhone,
            pickupLocation: dto.pickupLocation,
            dropoffLocation: dto.dropoffLocation,
            hours: dto.hours,
            service: dto.service,
            timing: dto.timing,
            scheduledAt: dto.scheduledAt,
            bookedAt: dto.bookedAt,
            vehicleClass: dto.vehicleClassName,
            vehicleClassSlug: dto.vehicleClassSlug,
            vehicleModel: dto.vehicleModel,
            pricingKind: dto.pricingKind,
            packageId: dto.packageId,
            amountCents: dto.fareCents,
            currency: dto.currency,
            paymentStatus: "paid",
            provider: "simulated",
            cardBrand: "visa",
            cardLast4: "4242",
          },
        }
      : null,
  };
}

beforeEach(() => {
  mockListAccountBookings.mockReset();
  mockGetAccountBookingDetail.mockReset();
  mockReplace.mockClear();

  document.addEventListener("focusin", handleFocusIn);
  HTMLDialogElement.prototype.showModal = function () {
    if (this.open) return;
    previousFocus.set(this, lastExternalFocus);
    this.open = true;
    const first =
      this.querySelector<HTMLElement>("[autofocus]") ??
      this.querySelector<HTMLElement>("button");
    first?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    const previous = previousFocus.get(this);
    previousFocus.delete(this);
    if (previous?.isConnected) previous.focus();
    this.dispatchEvent(new Event("close"));
  };
  vi.spyOn(window, "print").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  document.removeEventListener("focusin", handleFocusIn);
  lastExternalFocus = null;
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.restoreAllMocks();
});

function renderBookings(data?: AccountBookingsData) {
  return render(<AccountBookings labels={labels} locale="en" data={data} />);
}

describe("AccountBookings", () => {
  it("fetches server-paginated bookings, displays authoritative total, and paginates", async () => {
    const page1Booking = makeBookingDto({
      id: "trip_1",
      reference: "MSR-20261228-1001",
      receiptReference: "RCP-202612-1001",
      fareCents: 18000,
    });
    const page2Booking = makeBookingDto({
      id: "trip_2",
      reference: "MSR-20261205-1006",
      receiptReference: "RCP-202612-1006",
      status: "cancelled",
      fareCents: 9550,
    });

    mockListAccountBookings
      .mockResolvedValueOnce({
        bookings: [page1Booking],
        pagination: { page: 1, limit: 10, total: 12, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        bookings: [page2Booking],
        pagination: { page: 2, limit: 10, total: 12, totalPages: 2 },
      });

    const { container } = renderBookings();

    await waitFor(() => {
      expect(container.querySelector("[data-booking-count]")).toHaveTextContent(
        "12",
      );
    });

    expect(container.querySelector("[data-account-preview-note]")).toBeNull();
    expect(
      container.querySelector("[data-booking-row='trip_1']"),
    ).toHaveTextContent("$180");
    expect(
      container.querySelector("[data-booking-page-indicator]"),
    ).toHaveTextContent("Page 1 of 2");

    fireEvent.click(
      container.querySelector("[data-booking-page-next]") as HTMLElement,
    );

    await waitFor(() => {
      expect(mockListAccountBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, limit: 10 }),
        expect.any(AbortSignal),
      );
      expect(
        container.querySelector("[data-booking-row='trip_2']"),
      ).toHaveTextContent("$95.50");
    });
  });

  it("cancels pending search debounce timer on reset so stale search never fires", async () => {
    vi.useFakeTimers();
    const dto = makeBookingDto();
    mockListAccountBookings.mockResolvedValue({
      bookings: [dto],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const { container } = renderBookings();
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockListAccountBookings).toHaveBeenCalledTimes(1);

    const search = screen.getByRole("searchbox", {
      name: copy.filters.search,
    });
    fireEvent.change(search, { target: { value: "stale-query" } });

    // Click reset BEFORE the 300ms debounce timer fires
    fireEvent.click(
      container.querySelector("[data-booking-reset]") as HTMLElement,
    );

    await act(async () => {
      vi.advanceTimersByTime(500);
      await Promise.resolve();
    });

    // No request should ever have been sent with "stale-query"
    const calledSearches = mockListAccountBookings.mock.calls.map(
      (call) => (call[0] as { search?: string }).search,
    );
    expect(calledSearches).not.toContain("stale-query");
  });

  it("fetches authoritative booking detail for receipt dialog & print sheet including card metadata", async () => {
    const dto = makeBookingDto();
    mockListAccountBookings.mockResolvedValueOnce({
      bookings: [dto],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetAccountBookingDetail.mockResolvedValueOnce(makeDetailResponse(dto));

    const { container } = renderBookings();

    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_0003']"),
      ).not.toBeNull();
    });

    const trigger = container.querySelector(
      "[data-booking-row='trip_0003'] [data-booking-details-trigger]",
    ) as HTMLButtonElement;
    trigger.focus();
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(mockGetAccountBookingDetail).toHaveBeenCalledWith(
        "MSR-20261222-1003",
        expect.any(AbortSignal),
      );
      expect(
        container.querySelector("[data-receipt-dialog-card]"),
      ).toHaveTextContent("Visa •••• 4242");
    });

    const dialog = screen.getByRole("dialog", { name: copy.dialog.title });
    expect(dialog).toHaveTextContent("MSR-20261222-1003");
    expect(dialog).toHaveTextContent("RCP-202612-1003");
    expect(dialog).toHaveTextContent("$240");

    const printSheet = container.querySelector(
      "[data-receipt-print]",
    ) as HTMLElement;
    expect(printSheet).not.toBeNull();
    expect(printSheet).toHaveTextContent("Visa •••• 4242");
    expect(printSheet).not.toHaveTextContent(/Simulated preview/i);

    fireEvent.click(
      within(dialog).getByRole("button", { name: copy.dialog.print }),
    );
    expect(window.print).toHaveBeenCalledTimes(1);

    fireEvent.click(
      dialog.querySelector("[data-receipt-close]") as HTMLElement,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("handles nullable receiptReference and dropoffLocation cleanly", () => {
    const hourlyNoDropoff: PersonalBooking = {
      id: "trip_hourly",
      reference: "MSR-20261230-1099",
      receiptReference: null,
      status: "booked",
      paymentStatus: "paid",
      passengerName: "Nour Hassan",
      bookingContactName: "Nour Hassan",
      bookingContactEmail: "nour@example.com",
      bookingContactPhone: "+201001234567",
      from: "Maadi",
      to: null,
      scheduledAt: "2026-12-30T10:00:00Z",
      bookedAt: "2026-12-23T09:00:00Z",
      service: "hourly",
      timing: "scheduled",
      vehicleClassId: "executive-sedan",
      vehicleClassName: "Executive Sedan",
      vehicleModel: null,
      fareCents: 18000,
      currency: "USD",
      hours: 4,
      isAirportPickup: false,
      flightNumber: null,
    };

    const { container } = renderBookings({
      status: "ready",
      bookings: [hourlyNoDropoff],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const row = container.querySelector(
      "[data-booking-row='trip_hourly']",
    ) as HTMLElement;
    expect(row).toHaveTextContent(copy.table.noDropoff);
    expect(row).not.toHaveTextContent("null");

    fireEvent.click(
      row.querySelector("[data-booking-details-trigger]") as HTMLElement,
    );
    const dialog = screen.getByRole("dialog", { name: copy.dialog.title });
    expect(dialog).toHaveTextContent(copy.dialog.noReceipt);
    expect(dialog).toHaveTextContent(copy.dialog.noDropoff);
  });

  it("clamps search input to 100 characters and keeps filters accessible with retry skeleton on query error", async () => {
    const dto = makeBookingDto();
    let rejectQuery!: (reason?: unknown) => void;
    let resolveRetry!: (value: unknown) => void;
    const failedQuery = new Promise((_, reject) => {
      rejectQuery = reject;
    });
    const retryQuery = new Promise((resolve) => {
      resolveRetry = resolve;
    });

    mockListAccountBookings
      .mockResolvedValueOnce({
        bookings: [dto],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockReturnValueOnce(failedQuery)
      .mockReturnValueOnce(retryQuery);

    const { container } = renderBookings();

    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_0003']"),
      ).not.toBeNull();
    });

    const search = screen.getByRole("searchbox", {
      name: copy.filters.search,
    }) as HTMLInputElement;
    expect(search).toHaveAttribute("maxLength", "100");

    // Paste >100 chars and trigger immediate filter change to bypass debounce wait
    const pasted = "a".repeat(130);
    fireEvent.change(search, { target: { value: pasted } });
    expect(search.value).toHaveLength(100);

    fireEvent.change(
      container.querySelector("[data-booking-status-filter]") as HTMLElement,
      { target: { value: "booked" } },
    );

    await waitFor(() => {
      expect(mockListAccountBookings).toHaveBeenCalledTimes(2);
      expect(mockListAccountBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "booked",
          search: "a".repeat(100),
        }),
        expect.any(AbortSignal),
      );
    });

    await act(async () => {
      rejectQuery(new Error("boom"));
      await failedQuery.catch(() => {});
    });

    // Filters stay mounted and both Try again + Reset filters are available
    expect(
      container.querySelector("[data-booking-status-filter]"),
    ).not.toBeNull();
    expect(
      container.querySelector("[data-account-bookings-retry]"),
    ).not.toBeNull();
    expect(
      container.querySelector("[data-booking-error-reset]"),
    ).not.toBeNull();
    expect(container.querySelector("[data-booking-count]")).toHaveTextContent(
      "—",
    );

    // Retry shows inline refetch skeleton instead of a 0-count empty table
    fireEvent.click(
      container.querySelector("[data-account-bookings-retry]") as HTMLElement,
    );
    expect(
      container.querySelector("[data-account-bookings-refetching]"),
    ).not.toBeNull();
    expect(screen.queryByText(copy.noMatchesTitle)).toBeNull();
    expect(screen.queryByText(copy.emptyTitle)).toBeNull();

    await act(async () => {
      resolveRetry({
        bookings: [dto],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      await retryQuery;
    });

    await waitFor(() => {
      expect(container.querySelector("[data-booking-count]")).toHaveTextContent(
        "1",
      );
    });
  });

  it("renders empty state when total is 0 without active filters", () => {
    const { container } = renderBookings({
      status: "ready",
      bookings: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    expect(screen.getByText(copy.emptyTitle)).toBeVisible();
    expect(container.querySelector("[data-booking-status-filter]")).toBeNull();
  });
});
