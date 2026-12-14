import { describe, expect, it } from "vitest";
import { loadMessages } from "@/lib/i18n/messages";
import { routing } from "@/lib/i18n/routing";

function collectLeafEntries(
  record: Record<string, unknown>,
  prefix = "",
): Array<[string, string]> {
  const entries: Array<[string, string]> = [];

  for (const [key, value] of Object.entries(record)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      entries.push([path, value]);
    } else if (value !== null && typeof value === "object") {
      entries.push(
        ...collectLeafEntries(value as Record<string, unknown>, path),
      );
    } else {
      throw new Error(`Unexpected value type at message key "${path}"`);
    }
  }

  return entries.sort(([a], [b]) => a.localeCompare(b));
}

describe("translation message catalogs", () => {
  it("maintain exact key parity and non-empty strings across all locales", async () => {
    const catalogs = await Promise.all(
      routing.locales.map(async (locale) => ({
        locale,
        entries: collectLeafEntries(await loadMessages(locale)),
      })),
    );

    const baseline = catalogs[0];
    expect(baseline).toBeDefined();
    if (!baseline) {
      return;
    }

    const baselineKeys = baseline.entries.map(([key]) => key);
    expect(baselineKeys.length).toBeGreaterThan(0);

    for (const catalog of catalogs) {
      expect(catalog.entries.map(([key]) => key)).toEqual(baselineKeys);
      for (const [key, value] of catalog.entries) {
        expect(value.trim().length, `${catalog.locale}:${key}`).toBeGreaterThan(
          0,
        );
      }
    }
  });
});
