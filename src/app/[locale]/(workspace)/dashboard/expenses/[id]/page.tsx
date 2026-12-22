import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  CorporateExpenseDetail,
  findExpenseStatementById,
  getExpenseStatementIds,
} from "@/features/dashboard";
import type { AppMessages } from "@/lib/i18n/messages";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export function generateStaticParams() {
  return getExpenseStatementIds().map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/dashboard/expenses/[id]">): Promise<Metadata> {
  const { locale, id } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  if (!findExpenseStatementById(id)) {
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

  if (!findExpenseStatementById(id)) {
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
