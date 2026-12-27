import type { AppLocale } from "@/lib/i18n/routing";

export function formatIllustrativeUsd(
  amount: number,
  locale: AppLocale,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatUsdFromCents(
  amountCents: number,
  locale: AppLocale,
): string {
  const isWholeDollars = amountCents % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: isWholeDollars ? 0 : 2,
    maximumFractionDigits: isWholeDollars ? 0 : 2,
  }).format(amountCents / 100);
}
