import type { AppLocale } from "@/lib/i18n/routing";

const INTL_LOCALE_BY_APP_LOCALE: Record<AppLocale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-US-u-nu-latn",
  fr: "fr-FR-u-nu-latn",
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

/**
 * Formats an ISO calendar date (`YYYY-MM-DD`) using locale-aware `Intl.DateTimeFormat`
 * while preserving Latin digits across all locales (e.g. `20 سبتمبر 2026`).
 */
export function formatBookingDate(isoDate: string, locale: AppLocale): string {
  const match = DATE_PATTERN.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(utcDate.getTime()) ||
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return isoDate;
  }

  const formatter = new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    day: "numeric",
    month: locale === "ar" ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return formatter.format(utcDate);
}

/**
 * Formats a 24-hour wall-clock time (`HH:MM`) using locale-aware `Intl.DateTimeFormat`
 * with Latin digits and full Arabic period wording (`صباحاً` / `مساءً`).
 */
export function formatBookingTime(hhmm: string, locale: AppLocale): string {
  const match = TIME_PATTERN.exec(hhmm.trim());
  if (!match) {
    return hhmm;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    return hhmm;
  }

  const utcTime = new Date(Date.UTC(2026, 0, 1, hours, minutes));

  if (locale === "ar") {
    const formatter = new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE.ar, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    });

    const period = hours < 12 ? "صباحاً" : "مساءً";
    return formatter
      .formatToParts(utcTime)
      .map((part) => (part.type === "dayPeriod" ? period : part.value))
      .join("");
  }

  const formatter = new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: locale === "en",
    timeZone: "UTC",
  });

  return formatter.format(utcTime);
}
