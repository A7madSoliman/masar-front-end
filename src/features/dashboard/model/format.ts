import type { AppLocale } from "@/lib/i18n/routing";

export {
  fillTemplate,
  formatCount,
  formatStatementDate,
  formatTripDateTime,
} from "@/lib/format-workspace";

const INTL_LOCALE_BY_APP_LOCALE: Record<AppLocale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-US-u-nu-latn",
  fr: "fr-FR-u-nu-latn",
};

/** Returns the UTC `YYYY-MM` string for a given instant (defaults to now). */
export function getCurrentUtcMonth(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Formats a `YYYY-MM` statement month with the active locale. Uses UTC so the
 * label is identical on every machine and in every timezone.
 */
export function formatStatementMonth(
  locale: AppLocale,
  month: string = getCurrentUtcMonth(),
): string {
  const [year, monthNumber] = month.split("-").map(Number);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(monthNumber) ||
    monthNumber! < 1 ||
    monthNumber! > 12
  ) {
    return month;
  }

  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, monthNumber! - 1, 1)));
}

/**
 * Formats the inclusive UTC date range covered by a statement month, such as
 * "December 1 – 31, 2026". Uses UTC so the range never shifts across timezones.
 */
export function formatStatementPeriodRange(
  locale: AppLocale,
  month: string = getCurrentUtcMonth(),
): string {
  const [year, monthNumber] = month.split("-").map(Number);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(monthNumber) ||
    monthNumber! < 1 ||
    monthNumber! > 12
  ) {
    return month;
  }

  const start = new Date(Date.UTC(year!, monthNumber! - 1, 1));
  const end = new Date(Date.UTC(year!, monthNumber!, 0));

  return new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).formatRange(start, end);
}
