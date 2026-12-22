import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { CorporateTrips } from "@/features/dashboard";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/dashboard/trips">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "dashboard.trips" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocaleAlternates(locale, "/dashboard/trips"),
    robots: { index: false, follow: false },
  };
}

export default async function DashboardTripsPage({
  params,
}: PageProps<"/[locale]/dashboard/trips">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AppMessages;

  return <CorporateTrips labels={messages.dashboard.trips} locale={locale} />;
}
