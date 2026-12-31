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

  it("keeps capacity placeholders and exact Arabic destination-difference copy across locales", async () => {
    const catalogs = await Promise.all(
      routing.locales.map(async (locale) => ({
        locale,
        messages: await loadMessages(locale),
      })),
    );

    for (const { locale, messages } of catalogs) {
      const journey = messages.deferred.booking.journey;
      expect(journey.maxPassengersExceeded, locale).toContain("{max}");
      expect(journey.maxLuggageExceeded, locale).toContain("{max}");
      expect(journey.sameLocation.trim().length, locale).toBeGreaterThan(0);
      expect(journey.emailLockedHint.trim().length, locale).toBeGreaterThan(0);
      expect(journey.errors.cardLast4Invalid, locale).toContain("4");
      expect(
        messages.account.profile.profileCard.singleIdentityNotice.trim().length,
        locale,
      ).toBeGreaterThan(0);
    }

    const ar = catalogs.find((catalog) => catalog.locale === "ar");
    expect(ar?.messages.deferred.booking.journey.sameLocation).toBe(
      "يجب أن تكون الوجهة مختلفة عن موقع الاستلام.",
    );
  });

  it("keeps the exact fleet-capacity loading copy across all locales", async () => {
    const catalogs = await Promise.all(
      routing.locales.map(async (locale) => ({
        locale,
        messages: await loadMessages(locale),
      })),
    );
    const expected = {
      en: "Checking fleet capacity…",
      ar: "جارٍ التحقق من سعة الأسطول…",
      fr: "Vérification de la capacité de la flotte…",
    } as const;
    for (const { locale, messages } of catalogs) {
      expect(messages.deferred.booking.journey.loadingCapacity, locale).toBe(
        expected[locale],
      );
    }
  });

  it("excludes technical bcrypt jargon and Eastern Arabic digits from validation copy", async () => {
    const technicalJargon = /72\s*(?:bytes?|بايت|octets?)/i;
    const easternArabicDigits = /[\u0660-\u0669]/;
    const validationKeyPattern =
      /^(?:auth\.(?:bad|weak|fullName|phone|password|mismatch|invalidCode|expired)|contact\.validation\.|account\.profile\.(?:profileCard|password)\.errors\.|deferred\.booking\.journey\.(?:bad|nameTooLong|phoneRequired|required|errors\.cardLast4Invalid)|dashboard\.members\.inviteDialog\.errors\.|legal\.)/;

    for (const locale of routing.locales) {
      const entries = collectLeafEntries(await loadMessages(locale));
      const privacySectionOne = entries.find(
        ([key]) => key === "legal.privacy.sections.oneBody",
      )?.[1];
      expect(
        privacySectionOne,
        `${locale}:legal.privacy.sections.oneBody must disclose masar_session`,
      ).toContain("masar_session");

      for (const [key, value] of entries) {
        expect(
          technicalJargon.test(value),
          `${locale}:${key} must not expose 72-byte jargon`,
        ).toBe(false);

        if (locale === "ar" && validationKeyPattern.test(key)) {
          expect(
            easternArabicDigits.test(value),
            `ar:${key} must use unified Western Arabic numerals (0-9)`,
          ).toBe(false);
        }

        if (key.endsWith(".phonePlaceholder")) {
          expect(
            /\d/.test(value),
            `${locale}:${key} must use localized text rather than digit examples`,
          ).toBe(false);
        }
      }
    }
  });
});
