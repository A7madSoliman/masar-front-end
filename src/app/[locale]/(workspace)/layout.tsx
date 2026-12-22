import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { WorkspaceShell } from "@/features/dashboard";
import type { AppMessages } from "@/lib/i18n/messages";
import { routing } from "@/lib/i18n/routing";

export default async function WorkspaceLayout({
  children,
  params,
}: LayoutProps<"/[locale]"> & { children: ReactNode }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [messages, tMetadata, tLanguage] = await Promise.all([
    getMessages({ locale }),
    getTranslations({ locale, namespace: "metadata" }),
    getTranslations({ locale, namespace: "languageSwitcher" }),
  ]);
  const dashboard = (messages as AppMessages).dashboard;

  return (
    <WorkspaceShell
      brand={tMetadata("brand")}
      labels={dashboard.shell}
      languageLabel={tLanguage("label")}
      locale={locale}
    >
      {children}
    </WorkspaceShell>
  );
}
