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
    "Interactive preview: live route pricing will launch in the next milestone.",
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
    expect(screen.getByLabelText("Destination")).toHaveAttribute(
      "name",
      "destination",
    );
    expect(screen.queryByLabelText("Duration")).not.toBeInTheDocument();

    fireEvent.click(hourlyBtn);

    expect(pointToPointBtn).toHaveAttribute("aria-pressed", "false");
    expect(hourlyBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Duration")).toHaveAttribute("name", "hours");
    expect(screen.queryByLabelText("Destination")).not.toBeInTheDocument();
  });

  it("navigates to /booking on form submission", () => {
    render(<HeroBookingBar labels={LABELS} />);

    const submitButton = screen.getByRole("button", { name: "Continue" });
    fireEvent.click(submitButton);

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/booking");
  });
});
