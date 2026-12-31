// @vitest-environment jsdom

import type { ReactNode } from "react";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { ConfirmationStep } from "./confirmation-step";
import type { ConfirmedBooking } from "../model/checkout";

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

const l = en.deferred.booking.journey;

const confirmation: ConfirmedBooking = {
  bookingReference: "MSR-20261219-0007",
  confirmedAt: "2026-12-19T20:00:00.000Z",
  trip: {
    service: "pointToPoint",
    timing: "scheduled",
    pickup: "Cairo Airport",
    destination: "Zamalek",
    hours: "",
    date: "2026-12-20",
    time: "09:00",
    passengers: "2",
    luggage: "2",
  },
  packageId: "pyramids",
  vehicle: {
    kind: "model",
    classId: "executive-sedan",
    modelId: "mercedes-e-class",
  },
  passenger: {
    name: "Omar Hassan",
    phone: "+201001234567",
    email: "omar@example.com",
    other: true,
    passengerName: "Mona Hassan",
    passengerPhone: "+201009876543",
    airport: true,
    flight: "MS123",
  },
  quote: {
    classId: "executive-sedan",
    modelId: "mercedes-e-class",
    modelName: "Mercedes-Benz E-Class",
    amount: 145,
    currency: "USD",
    pricingKind: "fixedPackage",
  },
  paymentStatus: "paid",
};

function mockClipboard(writeText: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
}

function setup(overrides: Partial<ConfirmedBooking> = {}) {
  const onNewBooking = vi.fn();
  const result = render(
    <ConfirmationStep
      labels={l}
      locale="en"
      confirmation={{ ...confirmation, ...overrides }}
      packageLabels={{
        pyramids: en.home.packages.pyramids,
        coast: en.home.packages.coast,
        settlement: en.home.packages.settlement,
        alexandria: en.home.packages.alexandria,
        october: en.home.packages.october,
        ramses: en.home.packages.ramses,
      }}
      onNewBooking={onNewBooking}
    />,
  );
  return { onNewBooking, ...result };
}

describe("ConfirmationStep", () => {
  it("renders the verified receipt from the frozen confirmation snapshot only", () => {
    setup();
    const status = document.querySelector(
      "[data-confirmation-status]",
    ) as HTMLElement;
    expect(status).toHaveAttribute("role", "status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByText(l.confirmationNoticeTitle)).toBeVisible();
    expect(screen.getByText(l.confirmationNoticeBody)).toBeVisible();
    expect(screen.getByText(l.simulationBadge)).toBeVisible();

    const reference = screen.getByText(confirmation.bookingReference);
    expect(reference).toHaveAttribute("dir", "ltr");
    expect(screen.getByText(l.bookingReference)).toBeVisible();

    expect(screen.getByText(l.paid)).toBeVisible();
    expect(screen.getByText(l.paymentStatus)).toBeVisible();
    expect(screen.getByText(l.confirmedSummary)).toBeVisible();
    expect(screen.getByText(l.nextStepNote)).toBeVisible();
    expect(screen.getByText(en.home.packages.pyramids)).toBeVisible();
    expect(screen.getByText("Cairo Airport")).toBeVisible();
    expect(screen.getByText("Zamalek")).toBeVisible();
    expect(screen.getByText("Omar Hassan")).toBeVisible();
    expect(screen.getByText("+201001234567")).toBeVisible();
    expect(screen.getByText("omar@example.com")).toBeVisible();
    expect(screen.getByText("Mona Hassan")).toBeVisible();
    expect(screen.getByText("+201009876543")).toBeVisible();
    expect(screen.getByText("MS123")).toBeVisible();
    expect(screen.getByText(/Mercedes-Benz E-Class/)).toBeVisible();
    expect(screen.getByText("$145")).toBeVisible();
  });

  it("renders actual submitted card digits and never fabricates card metadata when absent or malformed", () => {
    const { rerender } = render(
      <ConfirmationStep
        labels={l}
        locale="en"
        confirmation={{
          ...confirmation,
          cardBrand: "mastercard",
          cardLast4: "5555",
        }}
        onNewBooking={vi.fn()}
      />,
    );
    expect(screen.getByText("MASTERCARD •••• 5555")).toBeVisible();
    expect(screen.queryByText(/4242/)).not.toBeInTheDocument();

    for (const cardLast4 of [null, undefined, "", "424", "12ab", "12345"]) {
      rerender(
        <ConfirmationStep
          labels={l}
          locale="en"
          confirmation={{
            ...confirmation,
            cardBrand: "visa",
            cardLast4,
          }}
          onNewBooking={vi.fn()}
        />,
      );
      expect(screen.queryByText(/••••/)).not.toBeInTheDocument();
      expect(screen.queryByText(/4242/)).not.toBeInTheDocument();
    }
  });

  it("copies the booking reference and reports success", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    setup();
    fireEvent.click(screen.getByRole("button", { name: l.copyReference }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(confirmation.bookingReference),
    );
    expect(screen.getByText(l.copiedReference)).toBeVisible();
  });

  it("reports copy failures without changing the receipt", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    mockClipboard(writeText);
    setup();
    fireEvent.click(screen.getByRole("button", { name: l.copyReference }));
    await waitFor(() => expect(screen.getByText(l.copyFailed)).toBeVisible());
    expect(screen.getByText(confirmation.bookingReference)).toBeVisible();
  });

  it("offers starting a new booking and returning home without a back action", () => {
    const props = setup();
    expect(
      screen.queryByRole("button", { name: l.back }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: l.newBooking }));
    expect(props.onNewBooking).toHaveBeenCalledTimes(1);
    const home = screen.getByRole("link", { name: l.returnHome });
    expect(home).toHaveAttribute("href", "/");
  });

  it("displays receipt reference, safe card summary, corporate org, and authenticated account/dashboard links", () => {
    const { rerender } = render(
      <ConfirmationStep
        labels={l}
        locale="en"
        isAuthenticated
        confirmation={{
          ...confirmation,
          receiptReference: "RCP-202612-0007",
          fareCents: 14550,
          cardBrand: "visa",
          cardLast4: "4242",
          scope: "personal",
        }}
        onNewBooking={vi.fn()}
      />,
    );
    expect(screen.getByText("RCP-202612-0007")).toHaveAttribute("dir", "ltr");
    expect(screen.getByText("VISA •••• 4242")).toBeVisible();
    expect(screen.getByText("$145.50")).toBeVisible();
    expect(
      screen.getByRole("link", { name: l.viewAccountBookings }),
    ).toHaveAttribute("href", "/account/bookings");

    rerender(
      <ConfirmationStep
        labels={l}
        locale="en"
        isAuthenticated
        confirmation={{
          ...confirmation,
          receiptReference: "RCP-202612-0008",
          scope: "corporate",
          organizationName: "Nukhba Executive Group",
        }}
        onNewBooking={vi.fn()}
      />,
    );
    expect(screen.getByText("Nukhba Executive Group")).toBeVisible();
    expect(
      screen.getByRole("link", { name: l.viewCorporateTrips }),
    ).toHaveAttribute("href", "/dashboard/trips");
  });
});
