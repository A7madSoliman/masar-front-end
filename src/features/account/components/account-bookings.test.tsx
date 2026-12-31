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
import { ApiClientError } from "@/lib/api/client";
import type {
  GetAccountBookingDetailResponse,
  PersonalBookingApiDto,
} from "@/lib/api/account";
import { AccountBookings, type AccountBookingsData } from "./account-bookings";
import type { PersonalBooking } from "../model/types";

const {
  mockListAccountBookings,
  mockGetAccountBookingDetail,
  mockCancelAccountBooking,
  mockReplace,
  mockRouter,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockListAccountBookings: vi.fn(),
    mockGetAccountBookingDetail: vi.fn(),
    mockCancelAccountBooking: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
  };
});

vi.mock("@/lib/api/account", () => ({
  listAccountBookings: mockListAccountBookings,
  getAccountBookingDetail: mockGetAccountBookingDetail,
  cancelAccountBooking: mockCancelAccountBooking,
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
  mockCancelAccountBooking.mockReset();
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

  it("passes symbols-only search verbatim and renders clean no-matches state without Page 1 of 0", async () => {
    const dto = makeBookingDto();
    mockListAccountBookings
      .mockResolvedValueOnce({
        bookings: [dto],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        bookings: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      });

    const { container } = renderBookings();
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_0003']"),
      ).not.toBeNull();
    });

    const search = screen.getByRole("searchbox", { name: copy.filters.search });
    fireEvent.change(search, { target: { value: "---" } });
    fireEvent.change(
      container.querySelector("[data-booking-status-filter]") as HTMLElement,
      { target: { value: "all" } },
    );

    await waitFor(() => {
      expect(mockListAccountBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "---" }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText(copy.noMatchesTitle)).toBeVisible();
    });
    expect(container.querySelector("[data-booking-pagination]")).toBeNull();
    expect(container.textContent).not.toMatch(/Page 1 of 0/i);
  });

  it("requires confirmation dialog to cancel a future booked trip, preserves receipt, keeps paid, and guards double-click", async () => {
    const futureBooking = makeBookingDto({
      id: "trip_future",
      reference: "MSR-20290115-2001",
      receiptReference: "RCP-202901-2001",
      status: "booked",
      scheduledAt: "2029-01-15T12:00:00.000Z",
    });
    const cancelledDto = { ...futureBooking, status: "cancelled" as const };
    let resolveCancel!: (value: unknown) => void;
    const pendingCancel = new Promise((resolve) => {
      resolveCancel = resolve;
    });

    mockListAccountBookings
      .mockResolvedValueOnce({
        bookings: [futureBooking],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        bookings: [cancelledDto],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
    mockGetAccountBookingDetail
      .mockResolvedValueOnce(makeDetailResponse(futureBooking))
      .mockResolvedValueOnce(makeDetailResponse(cancelledDto));
    mockCancelAccountBooking.mockReturnValueOnce(pendingCancel);

    const { container } = renderBookings();
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_future']"),
      ).not.toBeNull();
    });

    fireEvent.click(
      container.querySelector(
        "[data-booking-row='trip_future'] [data-booking-details-trigger]",
      ) as HTMLElement,
    );

    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-cancel-trigger]"),
      ).not.toBeNull();
    });

    // Clicking Cancel opens confirmation dialog — never cancels in 1 click
    fireEvent.click(
      container.querySelector("[data-booking-cancel-trigger]") as HTMLElement,
    );
    expect(mockCancelAccountBooking).not.toHaveBeenCalled();

    const confirmDialog = container.querySelector(
      "[data-cancel-booking-dialog]",
    ) as HTMLElement;
    expect(confirmDialog).toHaveTextContent(copy.cancel.dialogTitle);
    expect(confirmDialog).toHaveTextContent("MSR-20290115-2001");
    expect(confirmDialog).toHaveTextContent(copy.cancel.refundNotice);

    // Double-clicking Confirm only issues ONE API call
    const confirmBtn = confirmDialog.querySelector(
      "[data-cancel-booking-confirm]",
    ) as HTMLButtonElement;
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);
    expect(mockCancelAccountBooking).toHaveBeenCalledTimes(1);
    expect(mockCancelAccountBooking).toHaveBeenCalledWith("MSR-20290115-2001");

    await act(async () => {
      resolveCancel({
        booking: {
          ...cancelledDto,
          payment: makeDetailResponse(futureBooking).booking.payment,
        },
      });
      await pendingCancel;
    });

    await waitFor(() => {
      expect(
        container.querySelector("[data-cancel-booking-notice='success']"),
      ).toHaveTextContent(copy.cancel.success);
    });
    expect(
      container.querySelector("[data-receipt-dialog-card]"),
    ).toHaveTextContent("Visa •••• 4242");
    expect(container.querySelector("[data-booking-cancel-trigger]")).toBeNull();
    expect(mockListAccountBookings).toHaveBeenCalledTimes(2);
    expect(mockGetAccountBookingDetail).toHaveBeenCalledTimes(2);
  });

  it("hides cancel button for past booked trips and non-booked statuses", async () => {
    const pastBooked = makeBookingDto({
      id: "trip_past",
      reference: "MSR-20200101-1000",
      status: "booked",
      scheduledAt: "2020-01-01T10:00:00.000Z",
    });
    mockListAccountBookings.mockResolvedValueOnce({
      bookings: [pastBooked],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetAccountBookingDetail.mockResolvedValueOnce(
      makeDetailResponse(pastBooked),
    );

    const { container } = renderBookings();
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_past']"),
      ).not.toBeNull();
    });
    fireEvent.click(
      container.querySelector(
        "[data-booking-row='trip_past'] [data-booking-details-trigger]",
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(
        container.querySelector("[data-receipt-dialog-card]"),
      ).not.toBeNull();
    });
    expect(container.querySelector("[data-booking-cancel-trigger]")).toBeNull();
  });

  it("shows localized restriction notice on 403 DEMO_ACCOUNT_RESTRICTED without mutating state", async () => {
    const futureBooking = makeBookingDto({
      id: "trip_demo",
      reference: "MSR-20290115-2002",
      status: "booked",
      scheduledAt: "2029-01-15T12:00:00.000Z",
    });
    mockListAccountBookings.mockResolvedValueOnce({
      bookings: [futureBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetAccountBookingDetail.mockResolvedValueOnce(
      makeDetailResponse(futureBooking),
    );
    mockCancelAccountBooking.mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 403,
        code: "DEMO_ACCOUNT_RESTRICTED",
        message: "Demo restricted",
      }),
    );

    const { container } = renderBookings();
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_demo']"),
      ).not.toBeNull();
    });
    fireEvent.click(
      container.querySelector(
        "[data-booking-row='trip_demo'] [data-booking-details-trigger]",
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-cancel-trigger]"),
      ).not.toBeNull();
    });
    fireEvent.click(
      container.querySelector("[data-booking-cancel-trigger]") as HTMLElement,
    );
    fireEvent.click(
      container.querySelector("[data-cancel-booking-confirm]") as HTMLElement,
    );

    await waitFor(() => {
      expect(
        container.querySelector(
          "[data-cancel-booking-code='DEMO_ACCOUNT_RESTRICTED']",
        ),
      ).toHaveTextContent(copy.cancel.errors.demoAccountRestricted);
    });
    expect(mockListAccountBookings).toHaveBeenCalledTimes(1);
    expect(
      container.querySelector("[data-booking-row='trip_demo']"),
    ).toHaveTextContent(labels.status.booked);
  });

  it.each([
    [409, "TRIP_ALREADY_CANCELLED", copy.cancel.errors.alreadyCancelled, true],
    [409, "TRIP_NOT_CANCELLABLE", copy.cancel.errors.notCancellable, true],
    [409, "CANCELLATION_WINDOW_CLOSED", copy.cancel.errors.windowClosed, true],
    [404, "BOOKING_NOT_FOUND", copy.cancel.errors.notFound, false],
  ] as const)(
    "maps %i %s and refreshes server state",
    async (statusCode, code, expectedMessage, refreshDetail) => {
      const futureBooking = makeBookingDto({
        id: "trip_err",
        reference: "MSR-20290115-2003",
        status: "booked",
        scheduledAt: "2029-01-15T12:00:00.000Z",
      });
      mockListAccountBookings.mockResolvedValue({
        bookings: [futureBooking],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      mockGetAccountBookingDetail.mockResolvedValue(
        makeDetailResponse(futureBooking),
      );
      mockCancelAccountBooking.mockRejectedValueOnce(
        new ApiClientError({ statusCode, code, message: code }),
      );

      const { container } = renderBookings();
      await waitFor(() => {
        expect(
          container.querySelector("[data-booking-row='trip_err']"),
        ).not.toBeNull();
      });
      fireEvent.click(
        container.querySelector(
          "[data-booking-row='trip_err'] [data-booking-details-trigger]",
        ) as HTMLElement,
      );
      await waitFor(() => {
        expect(
          container.querySelector("[data-booking-cancel-trigger]"),
        ).not.toBeNull();
      });
      fireEvent.click(
        container.querySelector("[data-booking-cancel-trigger]") as HTMLElement,
      );
      fireEvent.click(
        container.querySelector("[data-cancel-booking-confirm]") as HTMLElement,
      );

      await waitFor(() => {
        expect(
          container.querySelector(`[data-cancel-booking-code='${code}']`),
        ).toHaveTextContent(expectedMessage);
      });
      expect(mockListAccountBookings).toHaveBeenCalledTimes(2);
      expect(mockGetAccountBookingDetail).toHaveBeenCalledTimes(
        refreshDetail ? 2 : 1,
      );
    },
  );

  it("keeps confirmation dialog open on retryable network error and redirects on 401", async () => {
    const futureBooking = makeBookingDto({
      id: "trip_net",
      reference: "MSR-20290115-2004",
      status: "booked",
      scheduledAt: "2029-01-15T12:00:00.000Z",
    });
    mockListAccountBookings.mockResolvedValueOnce({
      bookings: [futureBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockGetAccountBookingDetail.mockResolvedValueOnce(
      makeDetailResponse(futureBooking),
    );
    mockCancelAccountBooking
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 0,
          code: "NETWORK_ERROR",
          message: "offline",
          isNetworkError: true,
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 401,
          code: "UNAUTHORIZED",
          message: "expired",
        }),
      );

    const { container } = renderBookings();
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-row='trip_net']"),
      ).not.toBeNull();
    });
    fireEvent.click(
      container.querySelector(
        "[data-booking-row='trip_net'] [data-booking-details-trigger]",
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(
        container.querySelector("[data-booking-cancel-trigger]"),
      ).not.toBeNull();
    });
    fireEvent.click(
      container.querySelector("[data-booking-cancel-trigger]") as HTMLElement,
    );
    fireEvent.click(
      container.querySelector("[data-cancel-booking-confirm]") as HTMLElement,
    );

    await waitFor(() => {
      expect(
        container.querySelector("[data-cancel-booking-dialog-error]"),
      ).toHaveTextContent(copy.cancel.errors.networkError);
    });
    expect(
      container.querySelector("[data-cancel-booking-dialog]"),
    ).toHaveAttribute("open");

    // Retry resets cleanly and handles 401 via session guard
    fireEvent.click(
      container.querySelector("[data-cancel-booking-confirm]") as HTMLElement,
    );
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });
});
