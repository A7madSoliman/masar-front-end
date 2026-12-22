import type { AppLocale } from "@/lib/i18n/routing";
import { STATEMENT_MONTH } from "./fixtures";

const INTL_LOCALE_BY_APP_LOCALE: Record<AppLocale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-US-u-nu-latn",
  fr: "fr-FR-u-nu-latn",
};

/**
 * Formats the statement month with the active locale. Uses UTC so the label is
 * identical on every machine and in every timezone.
 */
export function formatStatementMonth(
  locale: AppLocale,
  month: string = STATEMENT_MONTH,
): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, monthNumber! - 1, 1)));
}

/** Fills `{name}` placeholders in a message string with values. */
export function fillTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key]! : match,
  );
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

/**
 * Formats the inclusive UTC date range covered by a statement month, such as
 * "December 1 – 31, 2026". Uses UTC so the range never shifts across timezones.
 */
export function formatStatementPeriodRange(
  locale: AppLocale,
  month: string = STATEMENT_MONTH,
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

/** Locale-aware count without currency. */
export function formatCount(value: number, locale: AppLocale): string {
  return new Intl.NumberFormat(locale).format(value);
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
