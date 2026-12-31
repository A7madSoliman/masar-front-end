import { describe, expect, it } from "vitest";
import { formatIllustrativeUsd, formatUsdFromCents } from "./format";

describe("currency formatters", () => {
  it("formats Arabic USD with Latin digits, $, and LTR isolate (no US$ or Arabic-Indic digits)", () => {
    expect(formatIllustrativeUsd(120, "ar")).toBe("\u2066$120\u2069");
    expect(formatUsdFromCents(12000, "ar")).toBe("\u2066$120\u2069");
    expect(formatUsdFromCents(205000, "ar")).toBe("\u2066$2,050\u2069");
    expect(formatUsdFromCents(12050, "ar")).toBe("\u2066$120.50\u2069");
    expect(formatUsdFromCents(-12000, "ar")).toBe("\u2066-$120\u2069");
    expect(formatUsdFromCents(12000, "ar")).not.toContain("US$");
    expect(formatUsdFromCents(12000, "ar")).not.toMatch(/[\u0660-\u0669]/);
  });

  it("formats non-USD currencies in Arabic with code and Latin digits", () => {
    expect(formatUsdFromCents(15000, "ar", "EUR")).toBe("\u2066150 EUR\u2069");
  });

  it("preserves English and French Intl currency formatting", () => {
    expect(formatUsdFromCents(12000, "en")).toBe("$120");
    expect(formatUsdFromCents(205000, "en")).toBe("$2,050");
    expect(formatUsdFromCents(12050, "en")).toBe("$120.50");
    expect(formatUsdFromCents(12000, "fr")).toContain("120");
    expect(formatUsdFromCents(12000, "fr")).toContain("$");
  });
});
