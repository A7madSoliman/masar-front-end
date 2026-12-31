// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import ar from "../../../../messages/ar.json";
import { ReviewStep } from "./review-step";
import type { VehicleQuote } from "../model/journey";

const l = en.deferred.booking.journey;
const quote: VehicleQuote = {
  classId: "executive-sedan",
  amount: 120,
  currency: "USD",
  pricingKind: "customQuote",
};
const trip = {
  service: "pointToPoint" as const,
  timing: "scheduled" as const,
  pickup: "Airport",
  destination: "Hotel",
  hours: "",
  date: "2028-02-29",
  time: "09:00",
  passengers: "2",
  luggage: "1",
};
const details = {
  name: "Omar Hassan",
  phone: "+201001234567",
  email: "omar@example.com",
  other: false,
  passengerName: "",
  passengerPhone: "",
  airport: false,
  flight: "",
};

function setup(
  revalidation: React.ComponentProps<typeof ReviewStep>["revalidation"],
  overrides: Partial<React.ComponentProps<typeof ReviewStep>> = {},
) {
  const props = {
    labels: l,
    locale: "en" as const,
    revalidation,
    holdCreating: false,
    trip,
    quote,
    details,
    onRetry: vi.fn(),
    onAcceptPriceChange: vi.fn(),
    onCreateHold: vi.fn(),
    onEditTrip: vi.fn(),
    onChangeVehicle: vi.fn(),
    onEditDetails: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
  const result = render(<ReviewStep {...props} />);
  return { ...props, ...result };
}

describe("ReviewStep", () => {
  it("keeps the read-only loading state visible with a disabled hold CTA", () => {
    const props = setup({ status: "loading" });
    expect(screen.getByText(l.revalidatingTitle)).toBeVisible();
    expect(screen.getByText(l.revalidatingBody)).toBeVisible();
    expect(
      screen.getByRole("button", { name: l.revalidatingCta }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: l.back }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(props.onCreateHold).not.toHaveBeenCalled();
  });

  it("creates a hold only from the valid state", () => {
    const props = setup({ status: "valid", quote });
    expect(screen.getByText(l.revalidationReadyTitle)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: l.createHold }));
    expect(props.onCreateHold).toHaveBeenCalledTimes(1);
  });

  it("requires explicit acceptance for a price increase", () => {
    const updatedQuote = { ...quote, amount: 145 };
    const props = setup({
      status: "priceChanged",
      previousQuote: quote,
      updatedQuote,
      accepted: false,
    });
    expect(screen.getByText(l.priceIncreasedTitle)).toBeVisible();
    expect(screen.getByText(l.previousTotal)).toBeVisible();
    expect(screen.getByText(l.updatedTotal)).toBeVisible();
    const create = screen.getByRole("button", { name: l.createHold });
    expect(create).toBeDisabled();
    const checkbox = screen.getByRole("checkbox", {
      name: l.acceptPriceChange,
    });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(props.onAcceptPriceChange).toHaveBeenCalledWith(true);

    props.rerender(
      <ReviewStep
        {...props}
        revalidation={{
          status: "priceChanged",
          previousQuote: quote,
          updatedQuote,
          accepted: true,
        }}
      />,
    );
    const enabledCreate = screen.getByRole("button", { name: l.createHold });
    expect(enabledCreate).toBeEnabled();
    fireEvent.click(enabledCreate);
    expect(props.onCreateHold).toHaveBeenCalledTimes(1);
  });

  it("shows a decreased total clearly without requiring extra acceptance", () => {
    const props = setup({
      status: "priceChanged",
      previousQuote: quote,
      updatedQuote: { ...quote, amount: 105 },
      accepted: true,
    });
    expect(screen.getByText(l.priceDecreasedTitle)).toBeVisible();
    expect(screen.getByText(l.priceDecreasedBody)).toBeVisible();
    expect(
      screen.queryByRole("checkbox", { name: l.acceptPriceChange }),
    ).not.toBeInTheDocument();
    const create = screen.getByRole("button", { name: l.createHold });
    expect(create).toBeEnabled();
    fireEvent.click(create);
    expect(props.onCreateHold).toHaveBeenCalledTimes(1);
  });

  it("offers changing the vehicle when availability is lost", () => {
    const props = setup({ status: "unavailable" });
    expect(screen.getByText(l.unavailableTitle)).toBeVisible();
    expect(screen.getByText(l.unavailableBody)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: l.createHold }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: l.changeVehicle }));
    expect(props.onChangeVehicle).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: l.back }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });

  it("offers retry on a revalidation error", () => {
    const props = setup({ status: "error" });
    expect(screen.getByText(l.reviewErrorTitle)).toBeVisible();
    expect(screen.getByText(l.reviewErrorBody)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: l.createHold }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: l.retry }));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
  });

  it("locks the hold actions while a hold is being created", () => {
    const props = setup({ status: "valid", quote }, { holdCreating: true });
    expect(screen.getByRole("button", { name: l.creatingHold })).toBeDisabled();
    expect(screen.getByRole("button", { name: l.back })).toBeDisabled();
    expect(props.onCreateHold).not.toHaveBeenCalled();
  });

  it("renders grouped trip, vehicle and passenger sections with quick edit actions", () => {
    const props = setup({ status: "valid", quote });
    expect(screen.getByText("Airport")).toBeVisible();
    expect(screen.getByText("Hotel")).toBeVisible();
    expect(screen.getByText("Omar Hassan")).toBeVisible();
    expect(screen.getByText("omar@example.com")).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: `${l.edit} ${l.trip}` }),
    );
    expect(props.onEditTrip).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole("button", { name: `${l.edit} ${l.vehicle}` }),
    );
    expect(props.onChangeVehicle).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole("button", { name: `${l.edit} ${l.details}` }),
    );
    expect(props.onEditDetails).toHaveBeenCalledTimes(1);
  });

  it("formats Arabic fares with $ (no US$) and avoids double closing parentheses", () => {
    const arLabels = ar.deferred.booking.journey;
    const { container } = setup(
      { status: "valid", quote },
      { labels: arLabels, locale: "ar" },
    );
    expect(container.textContent).toContain("$120");
    expect(container.textContent).not.toContain("US$");
    expect(container.textContent).not.toContain("))");
    expect(container.textContent).toContain(arLabels.customFare);
  });
});
