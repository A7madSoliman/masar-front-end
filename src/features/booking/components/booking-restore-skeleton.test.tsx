// @vitest-environment jsdom

import type { ReactNode } from "react";
import type * as NavigationModule from "@/lib/i18n/navigation";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import {
  PERSISTED_BOOKING_STEPS,
  loadBookingDraft,
  peekBookingDraftStep,
  saveBookingDraft,
} from "../model/draft-storage";
import { initialJourney } from "../model/journey-types";
import type { VehicleSearchResult } from "../model/vehicle-search";
import { BookingJourney } from "./booking-journey";
import {
  BookingPreloadSkeletons,
  BookingRestoreSkeleton,
} from "./booking-restore-skeleton";
import {
  instantSearch,
  packageLabels,
  testFleetCapacity,
} from "./booking-journey.test-helpers";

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

const labels = en.deferred.booking.journey;

const validTrip = {
  ...initialJourney.draft.trip,
  pickup: "Cairo International Airport",
  destination: "Four Seasons Nile Plaza",
  date: "2028-08-15",
  time: "14:30",
  passengers: "2",
  luggage: "1",
};

afterEach(() => {
  window.sessionStorage.clear();
  delete document.documentElement.dataset.bookingDraftStep;
  vi.restoreAllMocks();
});

describe("BookingRestoreSkeleton and zero-flash BookingJourney gate", () => {
  it.each(PERSISTED_BOOKING_STEPS)(
    "renders dedicated matched step skeleton, stepper, and summary skeleton for step %s",
    (step) => {
      const { container } = render(
        <BookingRestoreSkeleton step={step} labels={labels} />,
      );

      expect(
        container.querySelector(`[data-booking-skeleton-step="${step}"]`),
      ).not.toBeNull();
      expect(
        container.querySelector(`[data-booking-skeleton-stepper="${step}"]`),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-booking-skeleton-summary]"),
      ).not.toBeNull();
      if (step === "trip") {
        expect(
          container.querySelectorAll("[data-booking-skeleton-summary-row]"),
        ).toHaveLength(8);
        expect(
          container.querySelector("[data-booking-skeleton-summary-total]"),
        ).toBeNull();
      } else {
        expect(
          container.querySelectorAll("[data-booking-skeleton-summary-row]"),
        ).toHaveLength(5);
        expect(
          container.querySelector("[data-booking-skeleton-summary-total]"),
        ).not.toBeNull();
      }
      if (step === "vehicle") {
        expect(
          container.querySelectorAll("[data-booking-skeleton-vehicle-card]"),
        ).toHaveLength(3);
      }
    },
  );

  it("renders all 6 preload skeleton slots inside a hidden pre-hydration container", () => {
    const { container } = render(<BookingPreloadSkeletons labels={labels} />);
    const root = container.querySelector(
      '[data-booking-restore-skeleton="preload"]',
    );
    expect(root).not.toBeNull();
    expect(root).toHaveAttribute("aria-hidden", "true");
    for (const step of PERSISTED_BOOKING_STEPS) {
      expect(
        root?.querySelector(`[data-booking-skeleton-step="${step}"]`),
      ).not.toBeNull();
    }
  });

  it("opens Step 1 immediately with zero restore skeleton when no stored draft exists", () => {
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={testFleetCapacity}
        searchVehicles={instantSearch}
      />,
    );

    expect(
      container.querySelector("[data-booking-restore-skeleton]"),
    ).toBeNull();
    expect(container.querySelector("[data-booking-live-shell]")).not.toBeNull();
    expect(container.querySelector("#trip-pickup")).not.toBeNull();
  });

  it("renders ONLY the matched step skeleton with zero empty Step 1 flash while restoring, then clears dataset and renders the restored step", async () => {
    let resolveSearch!: (value: VehicleSearchResult) => void;
    const deferredSearch = vi.fn(
      () =>
        new Promise<VehicleSearchResult>((resolve) => {
          resolveSearch = resolve;
        }),
    );

    document.documentElement.dataset.bookingDraftStep = "details";
    saveBookingDraft({
      ownerUserId: null,
      step: "details",
      trip: validTrip,
      vehicle: { kind: "class", classId: "executive-sedan" },
      accessKind: "guest",
      bookingForOther: true,
    });

    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={testFleetCapacity}
        searchVehicles={deferredSearch}
      />,
    );

    // While live vehicle search is still pending, ONLY the matched details skeleton renders — never Step 1 inputs
    expect(
      container.querySelector('[data-booking-restore-skeleton="active"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-booking-skeleton-step="details"]'),
    ).not.toBeNull();
    expect(container.querySelector("[data-booking-live-shell]")).toBeNull();
    expect(container.querySelector("#trip-pickup")).toBeNull();

    const freshResult = await instantSearch({
      service: "pointToPoint",
      timing: "scheduled",
      pickup: validTrip.pickup,
      destination: validTrip.destination,
      hours: null,
      date: validTrip.date,
      time: validTrip.time,
      passengers: 2,
      luggage: 1,
    });

    await act(async () => {
      resolveSearch(freshResult);
    });

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: labels.details }),
      ).toBeVisible();
    });
    expect(
      container.querySelector("[data-booking-restore-skeleton]"),
    ).toBeNull();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
    expect(
      container.querySelector('[data-booking-restore-notice="detailsPrivacy"]'),
    ).toHaveTextContent(labels.restoreDetailsPrivacyNotice);
    expect(container.querySelector("#passengerName")).not.toBeNull();
  });

  it("clears the stored draft when Step 1 is emptied so remounting skips BookingRestoreSkeleton", async () => {
    const first = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={testFleetCapacity}
        searchVehicles={instantSearch}
      />,
    );

    const pickup =
      first.container.querySelector<HTMLInputElement>("#trip-pickup")!;
    const destination =
      first.container.querySelector<HTMLInputElement>("#trip-destination")!;
    fireEvent.change(pickup, {
      target: { value: "Cairo International Airport" },
    });
    fireEvent.change(destination, {
      target: { value: "Four Seasons Nile Plaza" },
    });

    await waitFor(() => {
      expect(loadBookingDraft()?.trip.pickup).toBe(
        "Cairo International Airport",
      );
    });

    fireEvent.change(pickup, { target: { value: "" } });
    fireEvent.change(destination, { target: { value: "" } });

    await waitFor(() => {
      expect(loadBookingDraft()).toBeNull();
    });
    expect(peekBookingDraftStep()).toBeNull();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
    first.unmount();

    const remounted = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={testFleetCapacity}
        searchVehicles={instantSearch}
      />,
    );

    expect(
      remounted.container.querySelector("[data-booking-restore-skeleton]"),
    ).toBeNull();
    expect(
      remounted.container.querySelector("[data-booking-live-shell]"),
    ).not.toBeNull();
    expect(remounted.container.querySelector("#trip-pickup")).toHaveValue("");
    expect(remounted.container.querySelector("#trip-destination")).toHaveValue(
      "",
    );
    expect(window.localStorage.length).toBe(0);
  });
});
