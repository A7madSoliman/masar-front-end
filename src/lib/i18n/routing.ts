import { defineRouting } from "next-intl/routing";

export const LOCALE_COOKIE_NAME = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const routing = defineRouting({
  locales: ["ar", "en", "fr"],
  defaultLocale: "ar",
  localePrefix: "always",
  localeDetection: false,
  localeCookie: {
    name: LOCALE_COOKIE_NAME,
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
  },
});

export type AppLocale = (typeof routing.locales)[number];
export type LocaleDirection = "rtl" | "ltr";

export const LOCALE_DIRECTION: Record<AppLocale, LocaleDirection> = {
  ar: "rtl",
  en: "ltr",
  fr: "ltr",
};

export const LOCALE_NATIVE_LABELS: Record<AppLocale, string> = {
  ar: "العربية",
  en: "English",
  fr: "Français",
};

export function getLocaleDirection(locale: AppLocale): LocaleDirection {
  return LOCALE_DIRECTION[locale];
}
