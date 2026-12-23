import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { AccountOverview } from "@/features/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "account.meta" });

  return {
    title: t("overviewTitle"),
    description: t("overviewDescription"),
    alternates: getLocaleAlternates(locale, "/account"),
    robots: { index: false, follow: false },
  };
}

export default async function AccountPage({
  params,
}: PageProps<"/[locale]/account">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AppMessages;
  const account = messages.account;

  return (
    <AccountOverview
      labels={{
        overview: account.overview,
        status: account.status,
        paymentStatus: account.paymentStatus,
        vehicleClasses: account.vehicleClasses,
      }}
      locale={locale}
    />
  );
}
