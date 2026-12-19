// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  HeroBookingBar,
  type HeroBookingBarLabels,
} from "@/features/marketing/components/hero-booking-bar";

const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn<(href: string) => void>(),
}));

vi.mock("@/lib/i18n/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NavigationModule>();
  return {
    ...actual,
    useRouter: () => ({
      push: mockPush,
      replace: vi.fn(),
      prefetch: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
    }),
  };
});

const LABELS: HeroBookingBarLabels = {
  modeLabel: "Trip mode",
  pointToPoint: "Point to Point",
  hourly: "Hourly",
  pickupLabel: "Pickup location",
  pickupPlaceholder: "Cairo International Airport",
  destinationLabel: "Destination",
  destinationPlaceholder: "Downtown Cairo or Hotel",
  hoursLabel: "Duration",
  hoursPlaceholder: "4 hours",
  dateLabel: "Date",
  timeLabel: "Time",
  submit: "Continue",
  previewNotice:
    "Continue to the booking journey: simulated availability, fares and checkout. No real reservation or payment is made.",
  requiresJavaScript:
    "Enable JavaScript to continue to the booking journey. No trip details will be sent.",
};

describe("HeroBookingBar", () => {
  beforeEach(() => {
    mockPush.mockReset();
  });

  it("toggles between Point-to-Point and Hourly modes and swaps the secondary field", () => {
    render(<HeroBookingBar labels={LABELS} />);

    const pointToPointBtn = screen.getByRole("button", {
      name: "Point to Point",
    });
    const hourlyBtn = screen.getByRole("button", { name: "Hourly" });

    expect(pointToPointBtn).toHaveAttribute("aria-pressed", "true");
    expect(hourlyBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByLabelText("Destination")).not.toHaveAttribute("name");
    expect(screen.queryByLabelText("Duration")).not.toBeInTheDocument();

    fireEvent.click(hourlyBtn);

    expect(pointToPointBtn).toHaveAttribute("aria-pressed", "false");
    expect(hourlyBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Duration")).not.toHaveAttribute("name");
    expect(screen.queryByLabelText("Destination")).not.toBeInTheDocument();
  });

  it("uses method=dialog and omits name attributes across both modes to prevent GET serialization", () => {
    const { container } = render(<HeroBookingBar labels={LABELS} />);
    const form = container.querySelector("form");

    expect(form).not.toBeNull();
    expect(form).toHaveAttribute("method", "dialog");
    expect(form).toHaveAttribute("novalidate");
    expect(form?.querySelectorAll("[name]")).toHaveLength(0);
    expect(Array.from(new FormData(form!).entries())).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Hourly" }));
    expect(form?.querySelectorAll("[name]")).toHaveLength(0);
    expect(Array.from(new FormData(form!).entries())).toEqual([]);
  });

  it("navigates to /booking on form submission without transferring entered values", () => {
    render(<HeroBookingBar labels={LABELS} />);

    fireEvent.change(screen.getByLabelText("Pickup location"), {
      target: { value: "Private Residence 42" },
    });
    fireEvent.change(screen.getByLabelText("Destination"), {
      target: { value: "Board Meeting HQ" },
    });

    const submitButton = screen.getByRole("button", { name: "Continue" });
    fireEvent.click(submitButton);

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/booking");
  });

  it("navigates to /booking on programmatic form submission in hourly mode", () => {
    const { container } = render(<HeroBookingBar labels={LABELS} />);

    fireEvent.click(screen.getByRole("button", { name: "Hourly" }));
    fireEvent.change(screen.getByLabelText("Duration"), {
      target: { value: "6 hours" },
    });

    const form = container.querySelector("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/booking");
  });

  it("formats selected date and time dynamically for Arabic with Latin digits and صباحاً / مساءً", () => {
    render(<HeroBookingBar locale="ar" labels={LABELS} />);

    const dateInput = screen.getByLabelText("Date");
    const timeInput = screen.getByLabelText("Time");

    expect(screen.getByText("20 ديسمبر 2026")).toBeInTheDocument();
    expect(screen.getByText("09:00 صباحاً")).toBeInTheDocument();

    fireEvent.change(dateInput, { target: { value: "2026-09-20" } });
    fireEvent.change(timeInput, { target: { value: "06:00" } });

    expect(screen.getByText("20 سبتمبر 2026")).toBeInTheDocument();
    expect(screen.getByText("06:00 صباحاً")).toBeInTheDocument();

    fireEvent.change(timeInput, { target: { value: "18:00" } });
    expect(screen.getByText("06:00 مساءً")).toBeInTheDocument();
  });

  it("formats selected date and time dynamically for French", () => {
    render(<HeroBookingBar locale="fr" labels={LABELS} />);

    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2026-09-20" },
    });
    fireEvent.change(screen.getByLabelText("Time"), {
      target: { value: "18:00" },
    });

    expect(screen.getByText("20 sept. 2026")).toBeInTheDocument();
    expect(screen.getByText("18:00")).toBeInTheDocument();
  });
});
