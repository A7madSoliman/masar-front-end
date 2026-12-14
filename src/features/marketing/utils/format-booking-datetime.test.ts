import { describe, expect, it } from "vitest";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/features/marketing/utils/format-booking-datetime";

describe("formatBookingDate", () => {
  it("formats Arabic dates with Latin digits and localized month names", () => {
    expect(formatBookingDate("2026-09-20", "ar")).toBe("20 سبتمبر 2026");
    expect(formatBookingDate("2026-12-20", "ar")).toBe("20 ديسمبر 2026");
  });

  it("formats English and French dates using Intl.DateTimeFormat", () => {
    expect(formatBookingDate("2026-09-20", "en")).toBe("Sep 20, 2026");
    expect(formatBookingDate("2026-09-20", "fr")).toBe("20 sept. 2026");
  });

  it("returns raw value safely for empty or invalid date strings", () => {
    expect(formatBookingDate("", "ar")).toBe("");
    expect(formatBookingDate("2026-02-31", "ar")).toBe("2026-02-31");
  });
});

describe("formatBookingTime", () => {
  it("formats Arabic morning and evening times with Latin digits and صباحاً / مساءً", () => {
    expect(formatBookingTime("06:00", "ar")).toBe("06:00 صباحاً");
    expect(formatBookingTime("18:00", "ar")).toBe("06:00 مساءً");
    expect(formatBookingTime("00:30", "ar")).toBe("12:30 صباحاً");
    expect(formatBookingTime("12:15", "ar")).toBe("12:15 مساءً");
  });

  it("formats English 12-hour and French 24-hour times", () => {
    expect(formatBookingTime("06:00", "en")).toMatch(/^06:00[\s\u202f]AM$/);
    expect(formatBookingTime("18:00", "en")).toMatch(/^06:00[\s\u202f]PM$/);
    expect(formatBookingTime("06:00", "fr")).toBe("06:00");
    expect(formatBookingTime("18:00", "fr")).toBe("18:00");
  });

  it("returns raw value safely for empty or out-of-range time strings", () => {
    expect(formatBookingTime("", "ar")).toBe("");
    expect(formatBookingTime("25:00", "ar")).toBe("25:00");
  });
});
