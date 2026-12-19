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
