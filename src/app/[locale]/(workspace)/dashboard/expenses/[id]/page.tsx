import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { CorporateExpenseDetail } from "@/features/dashboard";
import { STATEMENT_ID_REGEX } from "@/lib/api/corporate";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/dashboard/expenses/[id]">): Promise<Metadata> {
  const { locale, id } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  if (!STATEMENT_ID_REGEX.test(id)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "dashboard.expenses.detail",
  });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocaleAlternates(locale, `/dashboard/expenses/${id}`),
    robots: { index: false, follow: false },
  };
}

export default async function DashboardExpenseDetailPage({
  params,
}: PageProps<"/[locale]/dashboard/expenses/[id]">) {
  const { locale, id } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  if (!STATEMENT_ID_REGEX.test(id)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AppMessages;

  return (
    <CorporateExpenseDetail
      id={id}
      labels={messages.dashboard.expenses}
      locale={locale}
    />
  );
}
