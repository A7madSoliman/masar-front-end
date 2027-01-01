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
        fleetCapacity={testFleetCapacity}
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

  it("does NOT destroy an active hold on browser reload (pagehide), while explicit Back release still deletes it", async () => {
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

    const reloadPageHide = new Event("pagehide");
    Object.defineProperty(reloadPageHide, "persisted", { value: false });
    window.dispatchEvent(reloadPageHide);
    expect(releaseHold).not.toHaveBeenCalled();

    // Explicit Back action still releases the active hold
    click(labels.back);
    await waitFor(() => {
      expect(releaseHold).toHaveBeenCalledWith(
        "HLD-LEAVE-1",
        "guest-tok-leave",
        {
          keepalive: true,
        },
      );
    });
  });

  it("maps a released hold from post-payment sync to expired and offers renewal", async () => {
    const revalidate: RevalidateBookingService = async (input) => ({
      status: "valid",
      quote: input.quote,
    });
    const createHold = vi.fn(async (input) => ({
      holdId: "HLD-REL-SYNC",
      quote: input.quote,
      expiresAt: Date.now() + 600_000,
      guestHoldToken: "guest-tok-rel-sync",
    }));
    const syncHold = vi.fn().mockResolvedValue({
      status: "released" as const,
      expiresAt: Date.now() + 600_000,
    });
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
        fleetCapacity={testFleetCapacity}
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
    await waitFor(() => {
      expect(screen.getByText(labels.holdActiveLabel)).toBeVisible();
    });

    click(labels.payNow);
    await waitFor(() => {
      expect(syncHold).toHaveBeenCalledWith(
        "HLD-REL-SYNC",
        "guest-tok-rel-sync",
      );
      expect(screen.getByText(labels.holdExpiredBody)).toBeVisible();
    });
    expect(
      screen.getByRole("button", { name: labels.renewHold }),
    ).toBeEnabled();
  });
});
