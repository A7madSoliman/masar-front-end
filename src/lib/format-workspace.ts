import type { AppLocale } from "@/lib/i18n/routing";

const INTL_LOCALE_BY_APP_LOCALE: Record<AppLocale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-US-u-nu-latn",
  fr: "fr-FR-u-nu-latn",
};

/** Fills `{name}` placeholders in a message string with values. */
export function fillTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key]! : match,
  );
}

/** Locale-aware count without currency. */
export function formatCount(value: number, locale: AppLocale): string {
  return new Intl.NumberFormat(INTL_LOCALE_BY_APP_LOCALE[locale]).format(value);
}

/** Formats a UTC ISO instant as a calendar date for statement metadata. */
export function formatStatementDate(locale: AppLocale, iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Formats a UTC ISO instant for display in the Cairo (Africa/Cairo) timezone. */
export function formatTripDateTime(iso: string, locale: AppLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Cairo",
  }).format(date);
}
