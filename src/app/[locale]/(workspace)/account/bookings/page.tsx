import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { AccountBookings } from "@/features/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/bookings">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "account.meta" });

  return {
    title: t("bookingsTitle"),
    description: t("bookingsDescription"),
    alternates: getLocaleAlternates(locale, "/account/bookings"),
    robots: { index: false, follow: false },
  };
}

export default async function AccountBookingsPage({
  params,
}: PageProps<"/[locale]/account/bookings">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AppMessages;

  return <AccountBookings labels={messages.account} locale={locale} />;
}
