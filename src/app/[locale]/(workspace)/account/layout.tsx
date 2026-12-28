import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { AccountShell } from "@/features/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { routing } from "@/lib/i18n/routing";

/**
 * Personal account chrome shared by `/account`, `/account/bookings` and
 * `/account/profile`. It stays isolated from the corporate dashboard shell
 * and role controls.
 */
export default async function AccountLayout({
  children,
  params,
}: LayoutProps<"/[locale]/account"> & { children: ReactNode }) {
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

  return (
    <AccountShell
      brand={tMetadata("brand")}
      labels={appMessages.account.shell}
      languageLabel={tLanguage("label")}
      signOutFailedLabel={appMessages.auth.errors.signOutFailed}
    >
      {children}
    </AccountShell>
  );
}
