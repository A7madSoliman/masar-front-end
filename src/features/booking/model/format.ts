import type { AppLocale } from "@/lib/i18n/routing";

function normalizeCurrencyCode(currency?: string): string {
  const trimmed = currency?.trim().toUpperCase();
  return trimmed && /^[A-Z]{3}$/.test(trimmed) ? trimmed : "USD";
}

export function formatIllustrativeUsd(
  amount: number,
  locale: AppLocale,
  currency = "USD",
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: normalizeCurrencyCode(currency),
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatUsdFromCents(
  amountCents: number,
  locale: AppLocale,
  currency = "USD",
): string {
  const isWholeUnits = amountCents % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: normalizeCurrencyCode(currency),
    minimumFractionDigits: isWholeUnits ? 0 : 2,
    maximumFractionDigits: isWholeUnits ? 0 : 2,
  }).format(amountCents / 100);
}
