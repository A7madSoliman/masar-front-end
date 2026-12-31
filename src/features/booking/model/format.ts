import type { AppLocale } from "@/lib/i18n/routing";

function normalizeCurrencyCode(currency?: string): string {
  const trimmed = currency?.trim().toUpperCase();
  return trimmed && /^[A-Z]{3}$/.test(trimmed) ? trimmed : "USD";
}

function formatLocalizedCurrency(
  amount: number,
  locale: AppLocale,
  currency: string,
  fractionDigits: {
    minimumFractionDigits?: number;
    maximumFractionDigits: number;
  },
): string {
  const code = normalizeCurrencyCode(currency);
  if (locale === "ar") {
    const sign = amount < 0 ? "-" : "";
    const number = new Intl.NumberFormat("ar-u-nu-latn", fractionDigits).format(
      Math.abs(amount),
    );
    const formatted =
      code === "USD" ? `${sign}$${number}` : `${sign}${number} ${code}`;
    // Unicode LRI/PDI keeps `$120` ordered LTR inside RTL prose even without `<bdi dir="ltr">`.
    return `\u2066${formatted}\u2069`;
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    ...fractionDigits,
  }).format(amount);
}

export function formatIllustrativeUsd(
  amount: number,
  locale: AppLocale,
  currency = "USD",
): string {
  return formatLocalizedCurrency(amount, locale, currency, {
    maximumFractionDigits: 0,
  });
}

export function formatUsdFromCents(
  amountCents: number,
  locale: AppLocale,
  currency = "USD",
): string {
  const isWholeUnits = amountCents % 100 === 0;
  return formatLocalizedCurrency(amountCents / 100, locale, currency, {
    minimumFractionDigits: isWholeUnits ? 0 : 2,
    maximumFractionDigits: isWholeUnits ? 0 : 2,
  });
}
