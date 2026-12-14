import { describe, expect, it } from "vitest";
import { getLocaleAlternates } from "@/lib/i18n/metadata";

describe("localized metadata alternates", () => {
  it("builds relative alternates for the root path with Arabic as x-default", () => {
    expect(getLocaleAlternates("en")).toEqual({
      canonical: "/en",
      languages: {
        ar: "/ar",
        en: "/en",
        fr: "/fr",
        "x-default": "/ar",
      },
    });

    expect(getLocaleAlternates("ar", "")).toEqual({
      canonical: "/ar",
      languages: {
        ar: "/ar",
        en: "/en",
        fr: "/fr",
        "x-default": "/ar",
      },
    });
  });

  it("normalizes nested paths with or without a leading slash", () => {
    const expected = {
      canonical: "/fr/booking",
      languages: {
        ar: "/ar/booking",
        en: "/en/booking",
        fr: "/fr/booking",
        "x-default": "/ar/booking",
      },
    };

    expect(getLocaleAlternates("fr", "booking")).toEqual(expected);
    expect(getLocaleAlternates("fr", "/booking")).toEqual(expected);
  });
});
