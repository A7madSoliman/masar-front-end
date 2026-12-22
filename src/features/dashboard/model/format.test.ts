import { describe, expect, it } from "vitest";
import {
  fillTemplate,
  formatCount,
  formatStatementMonth,
  formatTripDateTime,
} from "./format";

describe("dashboard formatting", () => {
  it("formats the statement month in UTC for each locale", () => {
    expect(formatStatementMonth("en")).toBe("December 2026");
    expect(formatStatementMonth("fr")).toBe("décembre 2026");

    const arabic = formatStatementMonth("ar");
    expect(arabic).not.toBe(formatStatementMonth("en"));
    expect(arabic).toMatch(/2026|٢٠٢٦/);

    // A December statement must not shift into November at a negative offset.
    expect(formatStatementMonth("en", "2025-01")).toBe("January 2025");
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
});
