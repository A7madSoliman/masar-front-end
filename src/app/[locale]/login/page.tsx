import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DeferredMilestoneView } from "@/features/marketing/components/deferred-milestone-view";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/login">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "deferred.login" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocaleAlternates(locale, "/login"),
  };
}

export default async function LoginPreviewPage({
  params,
}: PageProps<"/[locale]/login">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return <DeferredMilestoneView milestone="login" />;
}
