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
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import ar from "../../../../messages/ar.json";
import { BookingJourney } from "./booking-journey";
import {
  instantSearch,
  packageLabels,
  testFleetCapacity,
} from "./booking-journey.test-helpers";
import { getCairoTodayDate, type FleetCapacity } from "../model/cairo-schedule";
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

describe("BookingJourney", () => {
  const labels = en.deferred.booking.journey;

  it("summarizes only active fields, loads vehicles, selects a model, and invalidates stale quotes on edit", async () => {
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

    const pickupInput = container.querySelector(
      "#trip-pickup",
    ) as HTMLInputElement;
    const destinationInput = container.querySelector(
      "#trip-destination",
    ) as HTMLInputElement;
    expect(pickupInput).toHaveValue("Cairo Airport");
    expect(destinationInput).toHaveValue("Giza Pyramids");

    const clearPackageButton = screen.getByRole("button", {
      name: labels.clearPackage,
    });
    const packageBanner = clearPackageButton.closest("div");
    expect(packageBanner).toHaveTextContent(labels.packageSelected);
    expect(packageBanner).toHaveTextContent(en.home.packages.pyramids);

    // Refining pickup keeps the fixed-package context active
    fireEvent.change(pickupInput, {
      target: { value: "Cairo Airport Terminal 3" },
    });
    expect(
      screen.getByRole("button", { name: labels.clearPackage }),
    ).toBeVisible();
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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
        fleetCapacity={testFleetCapacity}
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

  it("blocks Step 1 with inline fleet capacity and identical-location errors, then advances once corrected", async () => {
    const fleetCapacity = {
      maxPassengers: 6,
      maxLuggage: 5,
      classes: [
        { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
        { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
        { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
      ],
    };
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={fleetCapacity}
        searchVehicles={instantSearch}
      />,
    );
    const edit = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));

    edit(labels.pickup, "Cairo Airport");
    edit(labels.destination, "  cairo   airport ");
    edit(labels.date, "2028-02-29");
    edit(labels.time, "12:00");
    edit(labels.passengers, "999");
    edit(labels.luggage, "999");
    click(labels.next);

    expect(
      container.querySelector("#trip-destination-error"),
    ).toHaveTextContent(labels.sameLocation);
    expect(container.querySelector("#trip-passengers-error")).toHaveTextContent(
      labels.maxPassengersExceeded.replace("{max}", "6"),
    );
    expect(container.querySelector("#trip-luggage-error")).toHaveTextContent(
      labels.maxLuggageExceeded.replace("{max}", "5"),
    );
    expect(screen.getByRole("heading", { name: labels.trip })).toBeVisible();
    expect(document.activeElement).toBe(
      container.querySelector("#trip-destination"),
    );
    expect(screen.queryByText(labels.loadingVehicles)).toBeNull();

    edit(labels.destination, "Hotel");
    edit(labels.passengers, "6");
    edit(labels.luggage, "5");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
  });

  it("fails closed when SSR fleet capacity is null: loading disables Next, failure shows fleetUnavailable + Retry + focus, and retry success validates", async () => {
    const pending: Array<{
      resolve: (value: FleetCapacity | null) => void;
      reject: (error: unknown) => void;
    }> = [];
    const loadFleetCapacity = vi.fn(
      () =>
        new Promise<FleetCapacity | null>((resolve, reject) => {
          pending.push({ resolve, reject });
        }),
    );
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={null}
        loadFleetCapacity={loadFleetCapacity}
        searchVehicles={instantSearch}
      />,
    );
    const edit = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));

    await waitFor(() => {
      expect(loadFleetCapacity).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText(labels.loadingCapacity)).toBeVisible();
    expect(screen.getByRole("button", { name: labels.next })).toBeDisabled();

    edit(labels.pickup, "Airport");
    edit(labels.destination, "Hotel");
    edit(labels.date, "2028-02-29");
    edit(labels.time, "12:00");

    await act(async () => {
      pending[0]!.reject(new Error("capacity unavailable"));
    });
    await waitFor(() => {
      expect(
        container.querySelector("#trip-passengers-error"),
      ).toHaveTextContent(labels.fleetUnavailable);
    });
    expect(screen.queryByText(labels.loadingCapacity)).toBeNull();
    expect(screen.getByRole("button", { name: labels.retry })).toBeVisible();
    expect(document.activeElement).toBe(
      container.querySelector("#trip-passengers"),
    );
    expect(screen.getByRole("heading", { name: labels.trip })).toBeVisible();

    click(labels.next);
    expect(screen.getByRole("heading", { name: labels.trip })).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: labels.vehicle }),
    ).not.toBeInTheDocument();

    click(labels.retry);
    await waitFor(() => {
      expect(loadFleetCapacity).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByText(labels.loadingCapacity)).toBeVisible();
    expect(screen.getByRole("button", { name: labels.next })).toBeDisabled();
    expect(container.querySelector("#trip-passengers-error")).toBeNull();

    await act(async () => {
      pending[1]!.resolve(testFleetCapacity);
    });
    await waitFor(() => {
      expect(container.querySelector("#trip-passengers")).toHaveAttribute(
        "max",
        "6",
      );
    });
    expect(screen.queryByText(labels.loadingCapacity)).toBeNull();

    edit(labels.passengers, "7");
    click(labels.next);
    expect(container.querySelector("#trip-passengers-error")).toHaveTextContent(
      labels.maxPassengersExceeded.replace("{max}", "6"),
    );

    edit(labels.passengers, "6");
    click(labels.next);
    await waitFor(() => {
      expect(screen.getByText(labels.classes["executive-sedan"])).toBeVisible();
    });
  });

  it("treats an invalid client fleet-capacity payload as fail-closed and allows retrying", async () => {
    const loadFleetCapacity = vi.fn().mockResolvedValue({
      maxPassengers: -1,
      maxLuggage: 5,
      classes: [],
    });
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={null}
        loadFleetCapacity={loadFleetCapacity}
        searchVehicles={instantSearch}
      />,
    );

    await waitFor(() => {
      expect(
        container.querySelector("#trip-passengers-error"),
      ).toHaveTextContent(labels.fleetUnavailable);
    });
    expect(screen.getByRole("button", { name: labels.retry })).toBeVisible();
    await waitFor(() => {
      expect(document.activeElement).toBe(
        container.querySelector("#trip-passengers"),
      );
    });
  });

  it("maps search VALIDATION_ERROR field errors back onto Step 1 and clears them on edit", async () => {
    const searchVehicles: VehicleSearchService = vi.fn().mockResolvedValue({
      status: "error",
      code: "SERVICE_UNAVAILABLE",
      errorCode: "VALIDATION_ERROR",
      fieldErrors: {
        dropoffLocation: ["Pickup and dropoff locations must be different"],
        scheduledAt: ["scheduledAt must not be in the past"],
      },
    });
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={testFleetCapacity}
        searchVehicles={searchVehicles}
      />,
    );
    const edit = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });
    edit(labels.pickup, "Airport");
    edit(labels.destination, "Hotel");
    edit(labels.date, "2028-02-29");
    edit(labels.time, "12:00");
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    await waitFor(() => {
      expect(searchVehicles).toHaveBeenCalledTimes(1);
      expect(
        container.querySelector("#trip-destination-error"),
      ).toHaveTextContent(labels.sameLocation);
    });
    expect(container.querySelector("#trip-time-error")).toHaveTextContent(
      labels.scheduleInPast,
    );
    expect(screen.getByRole("heading", { name: labels.trip })).toBeVisible();

    edit(labels.destination, "New Cairo");
    expect(container.querySelector("#trip-destination-error")).toBeNull();
    expect(container.querySelector("#trip-time-error")).toBeNull();
  });

  it("surfaces fleetUnavailable and blocks Step 1 when the active fleet catalog is empty", () => {
    const { container } = render(
      <BookingJourney
        authLabels={en.auth}
        labels={labels}
        locale="en"
        packageLabels={packageLabels}
        fleetCapacity={{ maxPassengers: 0, maxLuggage: 0, classes: [] }}
        searchVehicles={instantSearch}
      />,
    );
    const edit = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: false }), {
        target: { value },
      });
    edit(labels.pickup, "Airport");
    edit(labels.destination, "Hotel");
    edit(labels.date, "2028-02-29");
    edit(labels.time, "12:00");
    fireEvent.click(screen.getByRole("button", { name: labels.next }));

    expect(container.querySelector("#trip-passengers-error")).toHaveTextContent(
      labels.fleetUnavailable,
    );
    expect(screen.getByRole("heading", { name: labels.trip })).toBeVisible();
    expect(document.activeElement).toBe(
      container.querySelector("#trip-passengers"),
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
        fleetCapacity={testFleetCapacity}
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

  it("renders client-fresh Cairo minDate, localized Arabic date/time overlay, and formatted Arabic BookingSummary without raw ISO or US$/double parens", async () => {
    const arLabels = ar.deferred.booking.journey;
    const { container } = render(
      <BookingJourney
        authLabels={ar.auth}
        labels={arLabels}
        locale="ar"
        packageLabels={{
          pyramids: ar.home.packages.pyramids,
          coast: ar.home.packages.coast,
          settlement: ar.home.packages.settlement,
          alexandria: ar.home.packages.alexandria,
          october: ar.home.packages.october,
          ramses: ar.home.packages.ramses,
        }}
        fleetCapacity={testFleetCapacity}
        searchVehicles={instantSearch}
      />,
    );

    const dateInput = container.querySelector("#trip-date") as HTMLInputElement;
    const timeInput = container.querySelector("#trip-time") as HTMLInputElement;
    expect(dateInput).toHaveAttribute("min", getCairoTodayDate());

    fireEvent.change(container.querySelector("#trip-pickup")!, {
      target: { value: "مطار القاهرة" },
    });
    fireEvent.change(container.querySelector("#trip-destination")!, {
      target: { value: "فندق رمسيس" },
    });
    fireEvent.change(dateInput, { target: { value: "2028-09-20" } });
    fireEvent.change(timeInput, { target: { value: "06:00" } });

    expect(
      container.querySelector('[data-trip-field-display="date"]'),
    ).toHaveTextContent("20 سبتمبر 2028");
    expect(
      container.querySelector('[data-trip-field-display="time"]'),
    ).toHaveTextContent("06:00 صباحاً");

    fireEvent.change(timeInput, { target: { value: "18:00" } });
    expect(
      container.querySelector('[data-trip-field-display="time"]'),
    ).toHaveTextContent("06:00 مساءً");

    const desktopSummary = container.querySelector(
      "[data-booking-summary-desktop] dl",
    )!;
    expect(desktopSummary).toHaveTextContent("20 سبتمبر 2028");
    expect(desktopSummary).toHaveTextContent("06:00 مساءً");
    expect(desktopSummary.textContent).not.toContain("2028-09-20");
    expect(desktopSummary.textContent).not.toContain("18:00");

    fireEvent.click(screen.getByRole("button", { name: arLabels.next }));
    await waitFor(() => {
      expect(
        screen.getByText(arLabels.classes["executive-sedan"]),
      ).toBeVisible();
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: arLabels.selectClass })[0]!,
    );
    expect(desktopSummary.textContent).toContain("$");
    expect(desktopSummary.textContent).not.toContain("US$");
    expect(desktopSummary.textContent).not.toContain("))");
  });
});
