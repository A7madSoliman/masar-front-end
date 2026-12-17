import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { BookingJourney } from "@/features/booking/booking-journey";
import { DeferredMilestoneView } from "@/features/marketing/components/deferred-milestone-view";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/booking">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "deferred.booking" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocaleAlternates(locale, "/booking"),
  };
}

export default async function BookingPreviewPage({
  params,
}: PageProps<"/[locale]/booking">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const { deferred, home } = await getMessages({ locale });
  return (
    <DeferredMilestoneView milestone="booking">
      <BookingJourney
        locale={locale}
        labels={deferred.booking.journey}
        packageLabels={{
          pyramids: home.packages.pyramids,
          coast: home.packages.coast,
          settlement: home.packages.settlement,
          alexandria: home.packages.alexandria,
          october: home.packages.october,
          ramses: home.packages.ramses,
        }}
      />
    </DeferredMilestoneView>
  );
}
