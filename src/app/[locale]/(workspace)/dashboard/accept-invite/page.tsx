import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { InviteAcceptance } from "@/features/dashboard";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/dashboard/accept-invite">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "dashboard.acceptInvite",
  });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocaleAlternates(locale, "/dashboard/accept-invite"),
    robots: { index: false, follow: false },
  };
}

export default async function DashboardAcceptInvitePage({
  params,
}: PageProps<"/[locale]/dashboard/accept-invite">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AppMessages;

  return (
    <InviteAcceptance
      labels={messages.dashboard.acceptInvite}
      locale={locale}
    />
  );
}
