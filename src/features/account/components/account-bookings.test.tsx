// @vitest-environment jsdom

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { AccountBookings, type AccountBookingsData } from "./account-bookings";
import type { PersonalBooking } from "../model/types";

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

beforeEach(() => {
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
  document.removeEventListener("focusin", handleFocusIn);
  lastExternalFocus = null;
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.restoreAllMocks();
});

function renderBookings(data?: AccountBookingsData) {
  return render(<AccountBookings labels={labels} locale="en" data={data} />);
}

function bookingRow(container: HTMLElement, id: string) {
  return container.querySelector(`[data-booking-row="${id}"]`) as HTMLElement;
}

function bookingCard(container: HTMLElement, id: string) {
  return container.querySelector(`[data-booking-card="${id}"]`) as HTMLElement;
}

function openFromElement(element: HTMLElement) {
  const trigger = element.querySelector(
    "[data-booking-details-trigger]",
  ) as HTMLButtonElement;
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

function statusSelect(container: HTMLElement) {
  return container.querySelector<HTMLSelectElement>(
    "[data-booking-status-filter]",
  )!;
}

function countBadge(container: HTMLElement) {
  return container.querySelector("[data-booking-count]") as HTMLElement;
}

describe("AccountBookings", () => {
  it("renders the personal bookings table, mobile cards, filters and receipt triggers", () => {
    const { container } = renderBookings();

    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(
      container.querySelector("[data-account-preview-note]"),
    ).toHaveTextContent(copy.simulationNote);
    expect(countBadge(container)).toHaveTextContent("6");
    expect(container.querySelectorAll("[data-booking-row]")).toHaveLength(6);
    expect(container.querySelectorAll("[data-booking-card]")).toHaveLength(6);
    expect(
      container.querySelectorAll("[data-booking-details-trigger]"),
    ).toHaveLength(12);

    const status = statusSelect(container);
    expect(status).toHaveValue("all");
    expect(Array.from(status.options).map((option) => option.value)).toEqual([
      "all",
      "booked",
      "inProgress",
      "completed",
      "cancelled",
    ]);
    const search = screen.getByRole("searchbox", {
      name: copy.filters.search,
    });
    expect(search).toHaveAttribute("type", "search");

    const { getByRole, queryByRole } = within(container);
    expect(getByRole("region", { name: copy.table.caption })).toBeVisible();
    expect(getByRole("table", { name: copy.table.caption })).toBeVisible();

    const row = bookingRow(container, "pbooking_0003");
    expect(row).toHaveTextContent("MSR-20261222-1003");
    expect(row).toHaveTextContent("RCP-202612-1003");
    expect(row).toHaveTextContent("Heliopolis");
    expect(row).toHaveTextContent("Cairo Festival City");
    expect(row).toHaveTextContent(labels.status.inProgress);
    expect(row).toHaveTextContent("$240");
    const card = bookingCard(container, "pbooking_0003");
    expect(card).toHaveTextContent("MSR-20261222-1003");
    expect(card).toHaveTextContent("RCP-202612-1003");
    expect(card).toHaveTextContent(labels.status.inProgress);
    expect(
      row.querySelector("[data-booking-details-trigger]"),
    ).toHaveTextContent(copy.table.openDetails);

    expect(
      screen.queryByRole("button", { name: /Cancel|Modify|Refund/i }),
    ).toBeNull();
    expect(queryByRole("dialog")).toBeNull();
    expect(container.querySelector("[data-receipt-print]")).toBeNull();
    expect(container).not.toHaveTextContent(
      /Nukhba|Corporate admin|Nadia Rashed/,
    );
  });

  it("opens the native receipt dialog with separate trip and payment statuses, prints and restores focus on close", () => {
    const { container } = renderBookings();
    const row = bookingRow(container, "pbooking_0003");
    const trigger = openFromElement(row);

    const dialog = screen.getByRole("dialog", { name: copy.dialog.title });
    expect(dialog).toBeVisible();
    expect(dialog).toHaveTextContent("MSR-20261222-1003");
    expect(dialog).toHaveTextContent("RCP-202612-1003");
    expect(within(dialog).getByText(labels.status.inProgress)).toBeVisible();
    expect(within(dialog).getByText(labels.paymentStatus.paid)).toBeVisible();
    expect(dialog).toHaveTextContent("Mona El-Masry");
    expect(dialog).toHaveTextContent("Tarek El-Masry");
    expect(dialog).toHaveTextContent("tarek.elmasry@example.com");
    expect(dialog).toHaveTextContent("Heliopolis");
    expect(dialog).toHaveTextContent("Cairo Festival City");
    expect(dialog).toHaveTextContent("$240");
    expect(dialog).toHaveTextContent(labels.service.hourly);
    expect(dialog).toHaveTextContent(labels.timing.scheduled);
    expect(dialog).toHaveTextContent("Executive SUV & MPV");
    expect(dialog).toHaveTextContent("Mercedes-Benz V-Class");
    expect(dialog).toHaveTextContent(copy.dialog.bookedForSomeoneElse);
    expect(dialog).toHaveTextContent(copy.dialog.policyNote);
    expect(dialog).toHaveTextContent(copy.dialog.receiptDescription);
    expect(dialog).toHaveTextContent(copy.dialog.printHint);
    expect(
      within(dialog).queryByRole("button", {
        name: /Cancel|Modify|Refund/i,
      }),
    ).toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);

    const printSheet = container.querySelector(
      "[data-receipt-print]",
    ) as HTMLElement;
    expect(printSheet).not.toBeNull();
    expect(printSheet).toHaveClass("hidden", "print:block");
    expect(printSheet).toHaveTextContent("MASAR");
    expect(printSheet).toHaveTextContent(copy.print.title);
    expect(printSheet).toHaveTextContent(copy.print.notice);
    expect(printSheet).toHaveTextContent("RCP-202612-1003");
    expect(printSheet).toHaveTextContent("MSR-20261222-1003");
    expect(printSheet).toHaveTextContent("Tarek El-Masry");
    expect(printSheet).toHaveTextContent("Mona El-Masry");
    expect(printSheet).toHaveTextContent("Heliopolis");
    expect(printSheet).toHaveTextContent("$240");
    expect(printSheet).toHaveTextContent(copy.print.passengerDiffers);

    fireEvent.click(
      within(dialog).getByRole("button", { name: copy.dialog.print }),
    );
    expect(window.print).toHaveBeenCalledTimes(1);

    fireEvent.click(
      dialog.querySelector("[data-receipt-close]") as HTMLElement,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelector("[data-receipt-print]")).toBeNull();
    expect(trigger).toHaveFocus();

    // A scheduled model booking shows its scheduled pickup and model.
    const rowWithModel = bookingRow(container, "pbooking_0001");
    openFromElement(rowWithModel);
    const scheduledDialog = screen.getByRole("dialog", {
      name: copy.dialog.title,
    });
    expect(scheduledDialog).toHaveTextContent(copy.dialog.scheduledAt);
    expect(scheduledDialog).toHaveTextContent("Mercedes-Benz E-Class");
    fireEvent.click(
      scheduledDialog.querySelector("[data-receipt-close]") as HTMLElement,
    );

    // An on-demand booking is class-only and uses requested pickup wording.
    openFromElement(bookingRow(container, "pbooking_0002"));
    const onDemandDialog = screen.getByRole("dialog", {
      name: copy.dialog.title,
    });
    expect(onDemandDialog).toHaveTextContent(copy.dialog.requestedAt);
    expect(onDemandDialog).toHaveTextContent(copy.dialog.onDemandVehicle);
    expect(onDemandDialog).toHaveTextContent("MSR-20270103-1002");
    fireEvent.click(
      onDemandDialog.querySelector("[data-receipt-close]") as HTMLElement,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("guards scheduled class-only vehicles from on-demand copy and keeps dialog headings subordinate", () => {
    const scheduledNoModel: PersonalBooking = {
      id: "pbooking_0099",
      reference: "MSR-20261230-1099",
      receiptReference: "RCP-202612-1099",
      status: "booked",
      paymentStatus: "paid",
      passengerName: "Tarek El-Masry",
      bookingContactName: "Tarek El-Masry",
      bookingContactEmail: "tarek.elmasry@example.com",
      from: "Cairo International Airport",
      to: "Alexandria",
      scheduledAt: "2026-12-30T10:00:00Z",
      bookedAt: "2026-12-23T09:00:00Z",
      service: "pointToPoint",
      timing: "scheduled",
      vehicleClassId: "executive-sedan",
      paidUsd: 120,
    };
    const { container } = renderBookings({
      status: "ready",
      bookings: [scheduledNoModel],
    });
    openFromElement(bookingRow(container, scheduledNoModel.id));

    const dialog = screen.getByRole("dialog", { name: copy.dialog.title });
    expect(
      within(dialog).getByRole("heading", {
        level: 2,
        name: copy.dialog.title,
      }),
    ).toBeVisible();
    for (const name of [
      copy.dialog.route,
      copy.dialog.schedule,
      copy.dialog.people,
    ]) {
      expect(
        within(dialog).getByRole("heading", { level: 3, name }),
      ).toBeVisible();
    }
    expect(within(dialog).queryByRole("heading", { level: 1 })).toBeNull();
    expect(dialog).toHaveTextContent(copy.dialog.scheduledAt);
    expect(dialog).toHaveTextContent(copy.dialog.classOnlyVehicle);
    expect(dialog).not.toHaveTextContent(copy.dialog.onDemandVehicle);

    const printSheet = container.querySelector(
      "[data-receipt-print]",
    ) as HTMLElement;
    expect(printSheet).toHaveTextContent(copy.dialog.classOnlyVehicle);
    expect(printSheet).not.toHaveTextContent(copy.dialog.onDemandVehicle);
    expect(
      within(printSheet).getByRole("heading", {
        level: 2,
        name: copy.print.title,
      }),
    ).toBeVisible();
    expect(printSheet.querySelector("h1")).toBeNull();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
  });

  it("filters in memory, resets from no matches and never touches URLs or Web Storage", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { container } = renderBookings();

    const status = statusSelect(container);
    const search = screen.getByRole("searchbox", {
      name: copy.filters.search,
    });

    fireEvent.change(status, { target: { value: "cancelled" } });
    expect(countBadge(container)).toHaveTextContent("1");
    expect(container.querySelectorAll("[data-booking-row]")).toHaveLength(1);
    expect(bookingRow(container, "pbooking_0006")).toHaveTextContent(
      "MSR-20261205-1006",
    );
    expect(
      screen.getByRole("button", { name: copy.filters.reset }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: copy.filters.reset }));
    expect(countBadge(container)).toHaveTextContent("6");
    expect(status).toHaveValue("all");

    fireEvent.change(status, { target: { value: "booked" } });
    expect(countBadge(container)).toHaveTextContent("2");
    expect(container.querySelectorAll("[data-booking-row]")).toHaveLength(2);
    expect(container).toHaveTextContent("MSR-20261228-1001");
    expect(container).toHaveTextContent("MSR-20270103-1002");
    fireEvent.click(screen.getByRole("button", { name: copy.filters.reset }));

    fireEvent.change(search, { target: { value: "MONA" } });
    expect(countBadge(container)).toHaveTextContent("1");
    expect(bookingRow(container, "pbooking_0003")).toHaveTextContent(
      "MSR-20261222-1003",
    );

    fireEvent.change(search, { target: { value: "rcp-202701-1002" } });
    expect(countBadge(container)).toHaveTextContent("1");
    expect(bookingRow(container, "pbooking_0002")).toHaveTextContent(
      "MSR-20270103-1002",
    );

    fireEvent.change(search, { target: { value: "smart village" } });
    expect(countBadge(container)).toHaveTextContent("1");
    expect(bookingRow(container, "pbooking_0006")).toHaveTextContent(
      "MSR-20261205-1006",
    );

    fireEvent.change(search, { target: { value: "airport" } });
    expect(countBadge(container)).toHaveTextContent("2");

    fireEvent.change(search, { target: { value: "no-such-booking" } });
    expect(countBadge(container)).toHaveTextContent("0");
    expect(container.querySelectorAll("[data-booking-row]")).toHaveLength(0);
    expect(container.querySelectorAll("[data-booking-card]")).toHaveLength(0);
    expect(screen.getByText(copy.noMatchesTitle)).toBeVisible();
    expect(screen.getByText(copy.noMatchesDescription)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: copy.filters.reset }));
    expect(countBadge(container)).toHaveTextContent("6");
    expect(status).toHaveValue("all");
    expect(search).toHaveValue("");
    expect(container.querySelectorAll("[data-booking-row]")).toHaveLength(6);

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("clears the selected booking and closes the dialog when filters hide it", () => {
    const { container } = renderBookings();
    openFromElement(bookingRow(container, "pbooking_0001"));
    const dialog = screen.getByRole("dialog", { name: copy.dialog.title });
    expect(dialog).toBeVisible();
    expect(container.querySelector("[data-receipt-print]")).not.toBeNull();

    act(() => {
      fireEvent.change(statusSelect(container), {
        target: { value: "cancelled" },
      });
    });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelector("[data-receipt-print]")).toBeNull();
    expect(countBadge(container)).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: copy.filters.reset }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelector("[data-receipt-print]")).toBeNull();
  });

  it("renders loading skeletons, error alerts and the empty state", () => {
    const loadingView = renderBookings({ status: "loading" });
    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(copy.loading);
    expect(
      loadingView.container.querySelector("[aria-busy='true']"),
    ).not.toBeNull();
    expect(
      loadingView.container.querySelectorAll("[data-booking-row]"),
    ).toHaveLength(0);
    loadingView.unmount();

    const errorView = renderBookings({ status: "error" });
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorDescription);
    expect(
      errorView.container.querySelectorAll("[data-booking-row]"),
    ).toHaveLength(0);
    errorView.unmount();

    const emptyView = renderBookings({ status: "ready", bookings: [] });
    expect(screen.getByText(copy.emptyTitle)).toBeVisible();
    expect(screen.getByText(copy.emptyDescription)).toBeVisible();
    expect(
      emptyView.container.querySelector("[data-account-empty='bookings']"),
    ).not.toBeNull();
    expect(countBadge(emptyView.container)).toHaveTextContent("0");
    expect(
      screen.queryByRole("searchbox", { name: copy.filters.search }),
    ).toBeNull();
    expect(
      emptyView.container.querySelector("[data-booking-status-filter]"),
    ).toBeNull();
    expect(
      emptyView.container.querySelectorAll("[data-booking-row]"),
    ).toHaveLength(0);
  });
});
