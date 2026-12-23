import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { AuthPageShell } from "@/features/auth/auth-card-shell";
import { ForgotPassword } from "@/features/auth/forgot-password";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/forgot-password">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const { auth } = await getMessages({ locale });

  return {
    title: auth.recovery.metaTitle,
    description: auth.recovery.metaDescription,
    alternates: getLocaleAlternates(locale, "/forgot-password"),
    robots: { index: false, follow: false },
  };
}

export default async function ForgotPasswordPage({
  params,
}: PageProps<"/[locale]/forgot-password">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const { auth } = await getMessages({ locale });

  return (
    <AuthPageShell>
      <ForgotPassword labels={auth} />
    </AuthPageShell>
  );
}
