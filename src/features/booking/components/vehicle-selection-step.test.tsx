// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ar from "../../../../messages/ar.json";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import type {
  SimulatedVehicleClass,
  VehicleSearchResult,
} from "../model/vehicle-search";
import { VehicleSelectionStep } from "./vehicle-selection-step";

function makeClasses(
  overrides: Partial<
    Record<SimulatedVehicleClass["id"], Partial<SimulatedVehicleClass>>
  > = {},
): SimulatedVehicleClass[] {
  const base: SimulatedVehicleClass[] = [
    {
      id: "executive-sedan",
      imageSrc: "/images/marketing/cta-luxury-sedan.webp",
      maxPassengers: 3,
      maxLuggage: 2,
      available: true,
      availableUnits: 2,
      eligibleForCapacity: true,
      amount: 110,
      fareCents: 11000,
      currency: "USD",
      pricingKind: "customQuote",
      models: [],
    },
    {
      id: "luxury-sedan",
      imageSrc: "/images/marketing/pillars-point.webp",
      maxPassengers: 3,
      maxLuggage: 3,
      available: true,
      availableUnits: 2,
      eligibleForCapacity: true,
      amount: 170,
      fareCents: 17000,
      currency: "USD",
      pricingKind: "customQuote",
      models: [],
    },
    {
      id: "executive-suv",
      imageSrc: "/images/marketing/pillars-corporate.webp",
      maxPassengers: 6,
      maxLuggage: 5,
      available: true,
      availableUnits: 2,
      eligibleForCapacity: true,
      amount: 190,
      fareCents: 19000,
      currency: "USD",
      pricingKind: "customQuote",
      models: [],
    },
  ];
  return base.map((item) => ({ ...item, ...(overrides[item.id] ?? {}) }));
}

function makeReadyResult(
  classes: SimulatedVehicleClass[],
): VehicleSearchResult {
  return {
    status: "ready",
    pricingKind: "customQuote",
    currency: "USD",
    classes,
  };
}

describe("VehicleSelectionStep capacity cards, reasons, and summary", () => {
  it.each([
    {
      locale: "en" as const,
      labels: en.deferred.booking.journey,
      expectedPassengersOnly: "Does not fit 4 passengers",
      expectedLuggageOnly: "Does not fit 3 bags",
      expectedBoth: "Does not fit 4 passengers & 3 bags",
      expectedUnavailable: "Unavailable",
    },
    {
      locale: "ar" as const,
      labels: ar.deferred.booking.journey,
      expectedPassengersOnly: "لا تستوعب 4 ركاب",
      expectedLuggageOnly: "لا تستوعب 3 حقائب",
      expectedBoth: "لا تستوعب 4 ركاب و3 حقائب",
      expectedUnavailable: "غير متاحة حاليًا",
    },
    {
      locale: "fr" as const,
      labels: fr.deferred.booking.journey,
      expectedPassengersOnly: "Ne peut pas accueillir 4 passagers",
      expectedLuggageOnly: "Ne peut pas accueillir 3 bagages",
      expectedBoth: "Ne peut pas accueillir 4 passagers et 3 bagages",
      expectedUnavailable: "Indisponible",
    },
  ])(
    "shows exact passenger-only, luggage-only, both, and sold-out reasons in $locale",
    ({
      locale,
      labels,
      expectedPassengersOnly,
      expectedLuggageOnly,
      expectedBoth,
      expectedUnavailable,
    }) => {
      const onSelect = vi.fn();

      // 1. Exceeds passengers only (4 passengers, 2 bags): both sedans disabled for passengers; SUV sold out (eligible but unavailable)
      const passengerView = render(
        <VehicleSelectionStep
          labels={labels}
          locale={locale}
          timing="scheduled"
          passengers={4}
          luggage={2}
          loading={false}
          result={makeReadyResult(
            makeClasses({
              "executive-sedan": {
                eligibleForCapacity: false,
                available: false,
                availableUnits: 0,
              },
              "luxury-sedan": {
                eligibleForCapacity: false,
                available: false,
                availableUnits: 0,
              },
              "executive-suv": {
                eligibleForCapacity: true,
                available: false,
                availableUnits: 0,
              },
            }),
          )}
          onSelect={onSelect}
          onRetry={vi.fn()}
          onNext={vi.fn()}
          onBack={vi.fn()}
        />,
      );

      const summary = passengerView.container.querySelector(
        "[data-vehicle-criteria-summary]",
      )!;
      expect(summary).toHaveTextContent(labels.vehicleCriteriaDisabledNote);

      const execSedan = passengerView.container.querySelector(
        '[data-vehicle-class="executive-sedan"]',
      )!;
      expect(execSedan).toHaveAttribute("data-disabled", "true");
      expect(execSedan.className).toContain("opacity-65");
      expect(execSedan.className).toContain("cursor-not-allowed");
      expect(execSedan.className).not.toContain("hover:border-border-gold");
      expect(
        execSedan.querySelector('[data-vehicle-status-reason="capacity"]'),
      ).toHaveTextContent(expectedPassengersOnly);

      const execBtn = execSedan.querySelector("button")!;
      expect(execBtn).toBeDisabled();
      fireEvent.click(execBtn);
      expect(onSelect).not.toHaveBeenCalled();

      // Capacity-eligible sold-out class shows Unavailable (never Capacity exceeded)
      const suv = passengerView.container.querySelector(
        '[data-vehicle-class="executive-suv"]',
      )!;
      expect(suv).toHaveAttribute("data-disabled", "true");
      expect(
        suv.querySelector('[data-vehicle-status-reason="unavailable"]'),
      ).toHaveTextContent(expectedUnavailable);
      expect(suv).not.toHaveTextContent(labels.capacityExceeded);
      passengerView.unmount();

      // 2. Exceeds luggage only (2 passengers, 3 bags): executive sedan exceeds bags only; luxury sedan + SUV available
      const luggageView = render(
        <VehicleSelectionStep
          labels={labels}
          locale={locale}
          timing="scheduled"
          passengers={2}
          luggage={3}
          loading={false}
          result={makeReadyResult(
            makeClasses({
              "executive-sedan": {
                eligibleForCapacity: false,
                available: false,
                availableUnits: 0,
              },
            }),
          )}
          onSelect={onSelect}
          onRetry={vi.fn()}
          onNext={vi.fn()}
          onBack={vi.fn()}
        />,
      );

      expect(
        luggageView.container.querySelector(
          '[data-vehicle-class="executive-sedan"] [data-vehicle-status-reason="capacity"]',
        ),
      ).toHaveTextContent(expectedLuggageOnly);
      const luxSedan = luggageView.container.querySelector(
        '[data-vehicle-class="luxury-sedan"]',
      )!;
      expect(luxSedan).not.toHaveAttribute("data-disabled");
      expect(luxSedan.className).toContain("hover:border-border-gold");
      expect(
        luxSedan.querySelector('[data-vehicle-status-reason="available"]'),
      ).toHaveTextContent(labels.available);
      fireEvent.click(luxSedan.querySelector("button")!);
      expect(onSelect).toHaveBeenCalledTimes(1);
      luggageView.unmount();

      // 3. Exceeds both passengers and luggage (4 passengers, 3 bags): executive sedan exceeds both
      const bothView = render(
        <VehicleSelectionStep
          labels={labels}
          locale={locale}
          timing="scheduled"
          passengers={4}
          luggage={3}
          loading={false}
          result={makeReadyResult(
            makeClasses({
              "executive-sedan": {
                eligibleForCapacity: false,
                available: false,
                availableUnits: 0,
              },
              "luxury-sedan": {
                eligibleForCapacity: false,
                available: false,
                availableUnits: 0,
              },
            }),
          )}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
          onNext={vi.fn()}
          onBack={vi.fn()}
        />,
      );

      expect(
        bothView.container.querySelector(
          '[data-vehicle-class="executive-sedan"] [data-vehicle-status-reason="capacity"]',
        ),
      ).toHaveTextContent(expectedBoth);
      expect(
        bothView.container.querySelector(
          '[data-vehicle-class="luxury-sedan"] [data-vehicle-status-reason="capacity"]',
        ),
      ).toHaveTextContent(expectedPassengersOnly);
      bothView.unmount();
    },
  );

  it("formats singular and zero counts naturally in the criteria summary and omits the disabled note when all classes fit", () => {
    const { container } = render(
      <VehicleSelectionStep
        labels={en.deferred.booking.journey}
        locale="en"
        timing="onDemand"
        passengers={1}
        luggage={0}
        loading={false}
        result={makeReadyResult(makeClasses())}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />,
    );

    const summary = container.querySelector("[data-vehicle-criteria-summary]")!;
    expect(summary).toHaveTextContent("1 passenger and no bags");
    expect(summary).not.toHaveTextContent(
      en.deferred.booking.journey.vehicleCriteriaDisabledNote,
    );
    expect(
      screen.getAllByRole("button", {
        name: en.deferred.booking.journey.selectClass,
      }),
    ).toHaveLength(3);
  });
});
