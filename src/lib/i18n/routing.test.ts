import { describe, expect, it } from "vitest";
import {
  getLocaleDirection,
  LOCALE_NATIVE_LABELS,
  routing,
} from "@/lib/i18n/routing";

describe("i18n routing configuration", () => {
  it("supports Arabic, English, and French with Arabic as the default", () => {
    expect(routing.locales).toEqual(["ar", "en", "fr"]);
    expect(routing.defaultLocale).toBe("ar");
    expect(routing.localePrefix).toBe("always");
    expect(routing.localeDetection).toBe(false);
    expect(routing.alternateLinks).toBe(false);
    expect(routing.localeCookie).toBe(false);
  });

  it("maps each supported locale to the expected writing direction", () => {
    expect(getLocaleDirection("ar")).toBe("rtl");
    expect(getLocaleDirection("en")).toBe("ltr");
    expect(getLocaleDirection("fr")).toBe("ltr");
  });

  it("exposes native labels for every supported locale", () => {
    expect(LOCALE_NATIVE_LABELS).toEqual({
      ar: "العربية",
      en: "English",
      fr: "Français",
    });
  });
});
