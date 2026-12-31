import { describe, expect, it } from "vitest";
import {
  fillTemplate,
  formatCount,
  formatStatementDate,
  formatStatementMonth,
  formatStatementPeriodRange,
  formatTripDateTime,
  getCurrentUtcMonth,
} from "./format";

describe("dashboard formatting", () => {
  it("formats the statement month in UTC for each locale", () => {
    expect(getCurrentUtcMonth(new Date("2026-12-15T12:00:00Z"))).toBe(
      "2026-12",
    );
    expect(formatStatementMonth("en", "2026-12")).toBe("December 2026");
    expect(formatStatementMonth("fr", "2026-12")).toBe("décembre 2026");

    const arabic = formatStatementMonth("ar", "2026-12");
    expect(arabic).not.toBe(formatStatementMonth("en", "2026-12"));
    expect(arabic).toMatch(/2026|٢٠٢٦/);

    // A December statement must not shift into November at a negative offset.
    expect(formatStatementMonth("en", "2025-01")).toBe("January 2025");
    expect(formatStatementMonth("en", "not-a-month")).toBe("not-a-month");
  });

  it("fills known placeholders and preserves unknown ones", () => {
    expect(
      fillTemplate("Welcome, {organization} · {month}", {
        organization: "Nukhba Executive Group",
        month: "December 2026",
      }),
    ).toBe("Welcome, Nukhba Executive Group · December 2026");
    expect(fillTemplate("{name} / {name}", { name: "Omar" })).toBe(
      "Omar / Omar",
    );
    expect(fillTemplate("Hello {missing}", {})).toBe("Hello {missing}");
  });

  it("formats counts with grouping", () => {
    expect(formatCount(1234, "en")).toBe("1,234");
    expect(formatCount(0, "en")).toBe("0");
    expect(formatCount(1234, "ar")).toBe("1,234");
    expect(formatCount(0, "ar")).toBe("0");
    expect(formatCount(12, "fr")).toBe("12");
  });

  it("formats trip instants in the Africa/Cairo timezone with Latin digits", () => {
    expect(formatTripDateTime("2026-12-18T06:00:00Z", "en")).toContain(
      "Dec 18, 2026",
    );
    expect(formatTripDateTime("2026-12-18T06:00:00Z", "en")).toContain("08:00");

    const french = formatTripDateTime("2026-12-18T06:00:00Z", "fr");
    expect(french).toContain("déc.");
    expect(french).toContain("08:00");

    const arabic = formatTripDateTime("2026-12-18T06:00:00Z", "ar");
    expect(arabic).toContain("2026");
    expect(arabic).toContain("08:00");

    expect(formatTripDateTime("not-a-date", "en")).toBe("not-a-date");
  });

  it("formats UTC statement period ranges and issue dates per locale", () => {
    const enRange = formatStatementPeriodRange("en", "2026-12");
    expect(enRange).toContain("December");
    expect(enRange).toContain("31, 2026");

    const frRange = formatStatementPeriodRange("fr", "2026-12");
    expect(frRange).toContain("31 décembre 2026");

    const arRange = formatStatementPeriodRange("ar", "2026-12");
    expect(arRange).toContain("ديسمبر");
    expect(arRange).toContain("2026");

    expect(formatStatementPeriodRange("en", "2025-02")).toContain("28, 2025");
    expect(formatStatementPeriodRange("en", "not-a-month")).toBe("not-a-month");

    expect(formatStatementDate("en", "2026-12-01T00:00:00Z")).toBe(
      "Dec 1, 2026",
    );
    expect(formatStatementDate("fr", "2026-12-01T00:00:00Z")).toContain(
      "1 déc. 2026",
    );
    expect(formatStatementDate("ar", "2026-12-01T00:00:00Z")).toContain(
      "ديسمبر",
    );
    expect(formatStatementDate("en", "not-a-date")).toBe("not-a-date");
  });
});
