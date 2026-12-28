import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { AccountProfile } from "@/features/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/profile">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "account.meta" });

  return {
    title: t("profileTitle"),
    description: t("profileDescription"),
    alternates: getLocaleAlternates(locale, "/account/profile"),
    robots: { index: false, follow: false },
  };
}

export default async function AccountProfilePage({
  params,
}: PageProps<"/[locale]/account/profile">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AppMessages;

  return (
    <AccountProfile
      labels={{ profile: messages.account.profile }}
      passwordLabels={{
        show: messages.auth.show,
        hide: messages.auth.hide,
        errors: {
          signOutFailed: messages.auth.errors.signOutFailed,
        },
      }}
    />
  );
}
