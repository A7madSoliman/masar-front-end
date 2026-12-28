// @vitest-environment jsdom

import type { ReactNode } from "react";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { BookingJourney } from "./booking-journey";
import type { RevalidateBookingService } from "../model/checkout";
import { stageBookingHandoff } from "../model/handoff";
import {
  evaluateSimulatedVehicleSearch,
  type VehicleSearchService,
} from "../model/vehicle-search";

vi.mock("@/lib/i18n/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NavigationModule>();
  return {
    ...actual,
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
  };
});

const instantSearch: VehicleSearchService = async (query) =>
  evaluateSimulatedVehicleSearch(query);

const packageLabels = {
  pyramids: en.home.packages.pyramids,
  coast: en.home.packages.coast,
  settlement: en.home.packages.settlement,
  alexandria: en.home.packages.alexandria,
  october: en.home.packages.october,
  ramses: en.home.packages.ramses,
};

describe("BookingJourney", () => {
  const labels = en.deferred.booking.journey;

  it("summarizes only active fields, loads vehicles, selects a model, and invalidates stale quotes on edit", async () => {
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
      />,
    );
    const edit = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));

    edit(labels.pickup, "Airport");
    edit(labels.destination, "Hotel");
    edit(labels.date, "2028-02-29");
    edit(labels.time, "12:00");
    click(labels.hourly);
    click(labels.onDemand);
    const summary = container.querySelector("dl");
    expect(summary).not.toHaveTextContent("Hotel");
    expect(summary).not.toHaveTextContent("12:00");

    click(labels.pointToPoint);
    click(labels.scheduled);
    expect(summary).toHaveTextContent("Hotel");
    expect(summary).toHaveTextContent("12:00");

    click(labels.next);

    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });

    // Specific-model pills appear only inside the selected class card
    expect(
      screen.queryByRole("button", { name: /Mercedes-Benz E-Class/ }),
    ).not.toBeInTheDocument();
    const classBtn = screen.getAllByRole("button", {
      name: labels.selectClass,
    })[0]!;
    fireEvent.click(classBtn);
    const modelBtn = screen.getByRole("button", {
      name: /Mercedes-Benz E-Class/,
    });
    expect(
      screen.queryByRole("button", { name: /Mercedes-Benz S-Class/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Mercedes-Benz V-Class/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(modelBtn);
    expect(modelBtn).toHaveAttribute("aria-pressed", "true");
    expect(summary).toHaveTextContent("Mercedes-Benz E-Class");
    expect(summary).toHaveTextContent(labels.customFare);

    // Going back and editing trip invalidates the stale selection and quote
    click(labels.back);
    expect(screen.getByDisplayValue("Hotel")).toBeVisible();
    edit(labels.destination, "New Cairo");
    expect(summary).not.toHaveTextContent("Mercedes-Benz E-Class");
  });

  it("consumes staged package handoff and displays fixed package fare", async () => {
    stageBookingHandoff({ kind: "package", packageId: "pyramids" });
    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
      />,
    );

    expect(screen.getByDisplayValue(en.home.packages.pyramids)).toBeVisible();
    fireEvent.change(screen.getByLabelText(labels.pickup, { exact: false }), {
      target: { value: "Downtown Cairo" },
    });
    fireEvent.change(screen.getByLabelText(labels.date, { exact: false }), {
      target: { value: "2028-12-22" },
    });
    fireEvent.change(screen.getByLabelText(labels.time, { exact: false }), {
      target: { value: "10:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    await waitFor(() => {
      expect(screen.getByText(labels.fixedPackageFare)).toBeVisible();
    });
  });

  it("renders class-only options for on-demand trips and handles recoverable errors", async () => {
    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: labels.onDemand }));
    fireEvent.change(screen.getByLabelText(labels.pickup, { exact: false }), {
      target: { value: "SIMULATE_ERROR" },
    });
    fireEvent.change(
      screen.getByLabelText(labels.destination, { exact: false }),
      { target: { value: "Hotel" } },
    );
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    await waitFor(() => {
      expect(screen.getByText(labels.errorTitle)).toBeVisible();
    });

    fireEvent.click(screen.getByRole("button", { name: labels.editTrip }));
    fireEvent.change(screen.getByLabelText(labels.pickup, { exact: false }), {
      target: { value: "Maadi" },
    });
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    await waitFor(() => {
      expect(screen.getByText(labels.onDemandClassOnly)).toBeVisible();
    });
    expect(
      screen.queryByRole("button", { name: /Mercedes-Benz E-Class/ }),
    ).not.toBeInTheDocument();
  });

  it("recovers from a rejected vehicle-search promise without getting stuck loading", async () => {
    let attempts = 0;
    const flakySearch: VehicleSearchService = async (query) => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("Simulated network failure");
      }
      return evaluateSimulatedVehicleSearch(query);
    };

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={flakySearch}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: labels.onDemand }));
    fireEvent.change(screen.getByLabelText(labels.pickup, { exact: false }), {
      target: { value: "Zamalek" },
    });
    fireEvent.change(
      screen.getByLabelText(labels.destination, { exact: false }),
      { target: { value: "Cairo Airport" } },
    );
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    await waitFor(() => {
      expect(screen.getByText(labels.errorTitle)).toBeVisible();
    });
    expect(screen.queryByText(labels.loadingVehicles)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: labels.retry }));
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
  });

  it("invalidates package context and switches to custom fare when destination is edited", async () => {
    stageBookingHandoff({ kind: "package", packageId: "pyramids" });
    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
      />,
    );

    expect(screen.getAllByText(labels.packageSelected)).toHaveLength(2);
    fireEvent.change(
      screen.getByLabelText(labels.destination, { exact: false }),
      { target: { value: "New Administrative Capital" } },
    );
    expect(screen.queryByText(labels.packageSelected)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(labels.pickup, { exact: false }), {
      target: { value: "Downtown Cairo" },
    });
    fireEvent.change(screen.getByLabelText(labels.date, { exact: false }), {
      target: { value: "2028-12-22" },
    });
    fireEvent.change(screen.getByLabelText(labels.time, { exact: false }), {
      target: { value: "10:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    await waitFor(() => {
      expect(screen.getByText(labels.customFare)).toBeVisible();
    });
    expect(screen.queryByText(labels.fixedPackageFare)).not.toBeInTheDocument();
  });

  it("revalidates proactively on review entry and recovers from a service error", async () => {
    let attempts = 0;
    const revalidateImpl: RevalidateBookingService = async (input) => {
      attempts += 1;
      if (attempts === 1) throw new Error("Simulated network failure");
      return { status: "valid", quote: input.quote };
    };
    const revalidate = vi.fn(revalidateImpl);
    const createHold = vi.fn();
    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);

    await waitFor(() => {
      expect(screen.getByText(labels.reviewErrorTitle)).toBeVisible();
    });
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(createHold).not.toHaveBeenCalled();
    click(labels.retry);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    expect(revalidate).toHaveBeenCalledTimes(2);
    expect(createHold).not.toHaveBeenCalled();
  });

  it("renders the stepper, collapsible mobile summary and quick edit links, skips gateway for guests, and uses details-specific copy", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    expect(
      container.querySelectorAll("[data-booking-stepper-desktop] li"),
    ).toHaveLength(7);
    expect(
      container.querySelector("[data-booking-step-progress]"),
    ).toHaveTextContent("Step 1 of 7 — Trip details");
    const summaryToggle = container.querySelector<HTMLButtonElement>(
      "[data-booking-summary-toggle]",
    )!;
    expect(summaryToggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(summaryToggle);
    expect(summaryToggle).toHaveAttribute("aria-expanded", "true");
    expect(
      container.querySelector("[data-booking-mobile-summary] dl"),
    ).toHaveTextContent(labels.service);

    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    fill(labels.date, "2028-02-29");
    fill(labels.time, "12:00");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    expect(screen.getByText(labels.detailsNotice)).toBeVisible();
    expect(screen.queryByText(labels.demo)).not.toBeInTheDocument();
    expect(screen.getByText(labels.guestCheckoutActive)).toBeVisible();

    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    expect(screen.getByText("omar@example.com")).toBeVisible();
    click(`${labels.edit} ${labels.vehicle}`);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: labels.vehicle }),
    );
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: labels.details }),
    );
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(`${labels.edit} ${labels.trip}`);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: labels.trip }),
    );
  });

  it("shows the corporate prepaid context from the in-memory handoff without writing Web Storage", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    stageBookingHandoff({
      kind: "corporate",
      organizationId: "org_nukhba_01",
      organizationName: "Nukhba Executive Group",
    });

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
      />,
    );

    expect(screen.getByText(labels.corporateTitle)).toBeVisible();
    expect(
      screen.getByText(
        labels.corporateNotice.replace(
          "{organization}",
          "Nukhba Executive Group",
        ),
      ),
    ).toBeVisible();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("releases an active hold when navigating back from payment and rotates idempotency key after 402 decline", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: `HLD-${createHold.mock.calls.length}`,
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
      guestHoldToken: "guest-tok-1234567890",
      quotedFareCents: Math.round(input.expectedTotal * 100),
      scope: input.scope ?? "personal",
      organizationId: input.organizationId ?? null,
    }));
    const releaseHold = vi.fn();
    const pay = vi
      .fn()
      .mockResolvedValueOnce({
        status: "failed",
        errorCode: "PAYMENT_FAILED",
        isNetworkError: false,
      })
      .mockResolvedValueOnce({
        status: "paid",
        booking: {
          bookingReference: "MSR-20280710-0001",
          receiptReference: "RCP-202807-0001",
          confirmedAt: "2028-07-10T10:00:00.000Z",
          trip: {
            service: "pointToPoint",
            timing: "onDemand",
            pickup: "Airport",
            destination: "Hotel",
            hours: "",
            date: "",
            time: "",
            passengers: "1",
            luggage: "0",
          },
          vehicle: { kind: "class", classId: "executive-sedan" },
          passenger: {
            name: "Omar Hassan",
            phone: "+201001234567",
            email: "omar@example.com",
            other: false,
            passengerName: "",
            passengerPhone: "",
            airport: false,
            flight: "",
          },
          quote: {
            classId: "executive-sedan",
            amount: 120,
            fareCents: 12000,
            currency: "USD",
            pricingKind: "customQuote",
          },
          fareCents: 12000,
          scope: "personal",
          cardBrand: "visa",
          cardLast4: "4242",
          paymentStatus: "paid",
        },
      });

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, releaseHold, pay }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });

    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });
    expect(createHold).toHaveBeenCalledTimes(1);

    // Back from payment releases active hold with guestHoldToken
    click(labels.back);
    expect(releaseHold).toHaveBeenCalledWith("HLD-1", "guest-tok-1234567890", {
      keepalive: true,
    });
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });

    // Re-create hold, hit 402 decline, then retry with rotated idempotencyKey
    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });
    click(labels.payNow);
    await waitFor(() => {
      expect(screen.getByText(labels.errors.paymentFailed)).toBeVisible();
    });

    click(labels.retryPayment);
    await waitFor(() => {
      expect(screen.getByText("MSR-20280710-0001")).toBeVisible();
    });
    expect(screen.getByText("RCP-202807-0001")).toBeVisible();
    const firstKey = pay.mock.calls[0]![0].idempotencyKey;
    const secondKey = pay.mock.calls[1]![0].idempotencyKey;
    expect(firstKey).not.toBe(secondKey);
  });

  it("handles 410 HOLD_EXPIRED returned from payment API cleanly", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-EXP-1",
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
    }));
    const pay = vi.fn().mockResolvedValueOnce({ status: "expired" });

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, pay }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });

    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });
    click(labels.payNow);
    await waitFor(() => {
      expect(screen.getByText(labels.holdExpiredBody)).toBeVisible();
    });
    expect(
      screen.getByRole("button", { name: labels.renewHold }),
    ).toBeEnabled();
  });

  it("preserves Idempotency-Key across local pending/502, hides Check status on back-nav 409 PAYMENT_IN_PROGRESS without local attempt, syncs hold on decline, and locks reconciliationPending", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const extendedExpiresAt = Date.now() + 9 * 60 * 1000;
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-AUDIT-1",
      quote: input.quote,
      expiresAt: Date.now() + 60_000,
      guestHoldToken: "guest-tok-audit",
    }));
    const releaseHold = vi.fn().mockResolvedValue("payment_in_progress");
    const syncHold = vi.fn().mockResolvedValue({
      status: "active" as const,
      expiresAt: extendedExpiresAt,
    });
    const pay = vi
      .fn()
      .mockResolvedValueOnce({
        status: "pending",
        errorCode: "PAYMENT_GATEWAY_UNAVAILABLE",
      })
      .mockResolvedValueOnce({
        status: "failed",
        errorCode: "PAYMENT_FAILED",
        isNetworkError: false,
      })
      .mockResolvedValueOnce({
        status: "pending",
        errorCode: "PAYMENT_RECONCILIATION_PENDING",
        reconciliationRequired: true,
      });

    const { unmount } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, releaseHold, syncHold, pay }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });

    // 1. Local pay attempt hits 502 pending -> Check payment status is shown and pagehide must NOT release.
    click(labels.payNow);
    await waitFor(() => {
      expect(
        screen.getByText(labels.errors.paymentGatewayUnavailable),
      ).toBeVisible();
    });
    const releaseCallsBeforePagehide = releaseHold.mock.calls.length;
    window.dispatchEvent(new Event("pagehide"));
    expect(releaseHold).toHaveBeenCalledTimes(releaseCallsBeforePagehide);

    // 2. Re-checking reuses the EXACT same Idempotency-Key and lands on PAYMENT_FAILED, triggering syncHold.
    click(labels.checkPaymentStatus);
    await waitFor(() => {
      expect(screen.getByText(labels.errors.paymentFailed)).toBeVisible();
    });
    expect(pay.mock.calls[0]![0].idempotencyKey).toBe(
      pay.mock.calls[1]![0].idempotencyKey,
    );
    await waitFor(() => {
      expect(syncHold).toHaveBeenCalledWith("HLD-AUDIT-1", "guest-tok-audit");
    });

    // 3. Retry after definitive PAYMENT_FAILED rotates Idempotency-Key; reconciliationPending locks Pay and hides Renew.
    click(labels.retryPayment);
    await waitFor(() => {
      expect(screen.getByText(labels.paymentReconciliationTitle)).toBeVisible();
    });
    expect(pay.mock.calls[2]![0].idempotencyKey).not.toBe(
      pay.mock.calls[1]![0].idempotencyKey,
    );
    expect(screen.getByRole("button", { name: labels.payNow })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: labels.renewHold }),
    ).not.toBeInTheDocument();

    // 4. Unmount while reconciliationPending must NOT release the hold.
    const releaseCallsBeforeUnmount = releaseHold.mock.calls.length;
    unmount();
    expect(releaseHold).toHaveBeenCalledTimes(releaseCallsBeforeUnmount);
  });

  it("hides Check payment status and makes zero payment calls when back-nav hits 409 PAYMENT_IN_PROGRESS without a local attempt", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-BACK-409",
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
      guestHoldToken: "guest-tok-409",
    }));
    const releaseHold = vi.fn().mockResolvedValue("payment_in_progress");
    const pay = vi.fn();

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, releaseHold, pay }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });

    click(labels.back);
    await waitFor(() => {
      expect(screen.getByText(labels.paymentPendingTitle)).toBeVisible();
    });
    expect(screen.getByText(labels.errors.paymentInProgress)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: labels.checkPaymentStatus }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: labels.payNow }),
    ).not.toBeInTheDocument();
    expect(pay).not.toHaveBeenCalled();
  });

  it("keeps the active hold and shows retryable error when Back DELETE fails with network/5xx", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-DEL-ERR",
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
      guestHoldToken: "guest-tok-del-err",
    }));
    const releaseHold = vi.fn().mockResolvedValue("failed");

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, releaseHold }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });

    click(labels.back);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        labels.errors.networkError,
      );
    });
    expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    expect(screen.getByRole("button", { name: labels.payNow })).toBeEnabled();
  });

  it("recovers an already-past hold to active when post-decline syncHold returns extended expiresAt", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const extendedExpiresAt = Date.now() + 2 * 60 * 1000;
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-GRACE-1",
      quote: input.quote,
      expiresAt: Date.now() - 1000,
      guestHoldToken: "guest-tok-grace",
    }));
    let resolveSync!: (
      val: { status: "active"; expiresAt: number } | null,
    ) => void;
    const syncHold = vi.fn(
      () =>
        new Promise<{ status: "active"; expiresAt: number } | null>(
          (resolve) => {
            resolveSync = resolve;
          },
        ),
    );
    const pay = vi.fn().mockResolvedValueOnce({
      status: "failed",
      errorCode: "PAYMENT_FAILED",
      isNetworkError: false,
    });

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, syncHold, pay }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(labels.createHold);
    // Hold initially expired due to stale expiresAt <= now; trigger recovery via bfcache pageshow sync.
    await waitFor(() => {
      expect(screen.getByText(labels.holdExpiredBody)).toBeVisible();
    });

    const pageshowEvent = new Event("pageshow");
    Object.defineProperty(pageshowEvent, "persisted", { value: true });
    window.dispatchEvent(pageshowEvent);
    await waitFor(() => {
      expect(syncHold).toHaveBeenCalledWith("HLD-GRACE-1", "guest-tok-grace");
    });

    resolveSync({ status: "active", expiresAt: extendedExpiresAt });
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });
    expect(screen.getByRole("button", { name: labels.payNow })).toBeEnabled();
  });

  it("handles HOLD_RELEASED payment response as renewable expired state and ignores bfcache pagehide", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-REL-PAY",
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
      guestHoldToken: "guest-tok-rel-pay",
    }));
    const releaseHold = vi.fn().mockResolvedValue("released");
    const pay = vi.fn().mockResolvedValueOnce({
      status: "expired",
      errorCode: "HOLD_RELEASED",
    });

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, releaseHold, pay }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });

    const bfcacheEvent = new Event("pagehide");
    Object.defineProperty(bfcacheEvent, "persisted", { value: true });
    window.dispatchEvent(bfcacheEvent);
    expect(releaseHold).not.toHaveBeenCalled();

    click(labels.payNow);
    await waitFor(() => {
      expect(screen.getByText(labels.errors.holdReleased)).toBeVisible();
    });
    expect(
      screen.getByRole("button", { name: labels.renewHold }),
    ).toBeEnabled();
  });

  it("releases an active idle hold with keepalive on pagehide", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-LEAVE-1",
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
      guestHoldToken: "guest-tok-leave",
    }));
    const releaseHold = vi.fn().mockResolvedValue("released");

    render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        searchVehicles={instantSearch}
        services={{ revalidate, createHold, releaseHold }}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });

    click(labels.onDemand);
    fill(labels.pickup, "Airport");
    fill(labels.destination, "Hotel");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: labels.selectClass })[0]!,
    );
    click(labels.continueNextMilestone);
    click(labels.guest);
    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Omar Hassan" },
    });
    fireEvent.change(document.getElementById("phone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.change(document.getElementById("email")!, {
      target: { value: "omar@example.com" },
    });
    click(labels.check);
    await waitFor(() => {
      expect(screen.getByText(labels.revalidationReadyTitle)).toBeVisible();
    });
    click(labels.createHold);
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });

    window.dispatchEvent(new Event("pagehide"));
    expect(releaseHold).toHaveBeenCalledWith("HLD-LEAVE-1", "guest-tok-leave", {
      keepalive: true,
    });
  });
});
