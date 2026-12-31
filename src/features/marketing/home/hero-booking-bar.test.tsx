// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import {
  clearBookingHandoff,
  consumeBookingHandoff,
} from "@/features/booking/model/handoff";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HeroBookingBar,
  type HeroBookingBarLabels,
} from "@/features/marketing/home/hero-booking-bar";

const SERVER_MIN_DATE = "2026-12-31";
const SERVER_DEFAULT_DATE = "2027-01-01";

function renderHero({
  locale = "en",
  defaultDate = SERVER_DEFAULT_DATE,
  minDate = SERVER_MIN_DATE,
}: {
  locale?: "ar" | "en" | "fr";
  defaultDate?: string;
  minDate?: string;
} = {}) {
  return render(
    <HeroBookingBar
      labels={LABELS}
      locale={locale}
      defaultDate={defaultDate}
      minDate={minDate}
    />,
  );
}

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
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T12:00:00.000Z"));
    mockPush.mockReset();
    clearBookingHandoff();
  });

  afterEach(() => {
    clearBookingHandoff();
    vi.useRealTimers();
  });

  it("toggles between Point-to-Point and Hourly modes and swaps the secondary field", () => {
    renderHero();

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
    const { container } = renderHero();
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
    renderHero();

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
    const { container } = renderHero();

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

  it("formats the dynamic Cairo date and selected time for Arabic with Latin digits and صباحاً / مساءً", () => {
    renderHero({ locale: "ar" });

    const dateInput = screen.getByLabelText("Date");
    const timeInput = screen.getByLabelText("Time");

    expect(dateInput).toHaveValue(SERVER_DEFAULT_DATE);
    expect(dateInput).toHaveAttribute("min", SERVER_MIN_DATE);
    expect(screen.getByText("1 يناير 2027")).toBeInTheDocument();
    expect(screen.getByText("09:00 صباحاً")).toBeInTheDocument();

    fireEvent.change(dateInput, { target: { value: "2027-09-20" } });
    fireEvent.change(timeInput, { target: { value: "06:00" } });

    expect(screen.getByText("20 سبتمبر 2027")).toBeInTheDocument();
    expect(screen.getByText("06:00 صباحاً")).toBeInTheDocument();

    fireEvent.change(timeInput, { target: { value: "18:00" } });
    expect(screen.getByText("06:00 مساءً")).toBeInTheDocument();
  });

  it("formats the dynamic Cairo date and selected time for French", () => {
    renderHero({ locale: "fr" });

    const dateInput = screen.getByLabelText("Date");
    expect(dateInput).toHaveValue(SERVER_DEFAULT_DATE);
    expect(dateInput).toHaveAttribute("min", SERVER_MIN_DATE);
    expect(screen.getByText("1 janv. 2027")).toBeInTheDocument();

    fireEvent.change(dateInput, {
      target: { value: "2027-09-20" },
    });
    fireEvent.change(screen.getByLabelText("Time"), {
      target: { value: "18:00" },
    });

    expect(screen.getByText("20 sept. 2027")).toBeInTheDocument();
    expect(screen.getByText("18:00")).toBeInTheDocument();
  });

  it("renders the dynamic Cairo default and min date in English, Arabic, and French", () => {
    const expectedDateCopy = {
      ar: "1 يناير 2027",
      en: "Jan 1, 2027",
      fr: "1 janv. 2027",
    } as const;

    for (const locale of ["ar", "en", "fr"] as const) {
      const view = renderHero({ locale });
      const dateInput = view.getByLabelText("Date");
      expect(dateInput).toHaveValue(SERVER_DEFAULT_DATE);
      expect(dateInput).toHaveAttribute("min", SERVER_MIN_DATE);
      expect(view.getByText(expectedDateCopy[locale])).toBeInTheDocument();
      view.unmount();
    }
  });

  it("refreshes a stale ISR-cached default on mount after Cairo midnight", () => {
    // 2026-12-31T22:00:05Z is already 2027-01-01 00:00:05 in Cairo, so both the
    // server-cached min date (2026-12-31) and default (2027-01-01) must advance.
    vi.setSystemTime(new Date("2026-12-31T22:00:05.000Z"));
    renderHero({ locale: "ar" });

    const dateInput = screen.getByLabelText("Date");
    expect(dateInput).toHaveAttribute("min", "2027-01-01");
    expect(dateInput).toHaveValue("2027-01-02");
    expect(screen.getByText("2 يناير 2027")).toBeInTheDocument();
  });

  it("refreshes an untouched date before submit if the page stays open past Cairo midnight", () => {
    renderHero();
    expect(screen.getByLabelText("Date")).toHaveValue("2027-01-01");
    expect(screen.getByLabelText("Date")).toHaveAttribute("min", "2026-12-31");

    // Advance past Cairo midnight into 2027-01-02 without remounting/re-rendering.
    vi.setSystemTime(new Date("2027-01-01T22:00:05.000Z"));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByLabelText("Date")).toHaveAttribute("min", "2027-01-02");
    expect(screen.getByLabelText("Date")).toHaveValue("2027-01-03");
    expect(consumeBookingHandoff()).toMatchObject({
      kind: "search",
      trip: { date: "2027-01-03" },
    });
    expect(mockPush).toHaveBeenCalledWith("/booking");
  });

  it("does not overwrite a date the user edited even after Cairo midnight", () => {
    renderHero();
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2027-02-14" },
    });
    vi.setSystemTime(new Date("2027-01-01T22:00:05.000Z"));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByLabelText("Date")).toHaveAttribute("min", "2027-01-02");
    expect(screen.getByLabelText("Date")).toHaveValue("2027-02-14");
    expect(consumeBookingHandoff()).toMatchObject({
      kind: "search",
      trip: { date: "2027-02-14" },
    });
  });
});
