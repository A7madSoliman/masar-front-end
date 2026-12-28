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

/**
 * Corporate dashboard chrome. Mounted at the dashboard segment so personal
 * account routes can use their own AccountShell inside the shared workspace
 * route group.
 */
export default async function DashboardLayout({
  children,
  params,
}: LayoutProps<"/[locale]/dashboard"> & { children: ReactNode }) {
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
  const appMessages = messages as AppMessages;
  const dashboard = appMessages.dashboard;

  return (
    <WorkspaceShell
      brand={tMetadata("brand")}
      labels={dashboard.shell}
      languageLabel={tLanguage("label")}
      locale={locale}
      signOutFailedLabel={appMessages.auth.errors.signOutFailed}
    >
      {children}
    </WorkspaceShell>
  );
}
