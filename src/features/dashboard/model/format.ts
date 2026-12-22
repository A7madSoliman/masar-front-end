import type { AppLocale } from "@/lib/i18n/routing";
import { STATEMENT_MONTH } from "./fixtures";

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

/** Locale-aware count without currency. */
export function formatCount(value: number, locale: AppLocale): string {
  return new Intl.NumberFormat(locale).format(value);
}
