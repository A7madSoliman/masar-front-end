// @vitest-environment jsdom

import type { ReactNode } from "react";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { BookingJourney } from "./booking-journey";
import {
  instantSearch,
  packageLabels,
  testFleetCapacity,
} from "./booking-journey.test-helpers";
import type { RevalidateBookingService } from "../model/checkout";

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

describe("BookingJourney", () => {
  const labels = en.deferred.booking.journey;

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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
});
