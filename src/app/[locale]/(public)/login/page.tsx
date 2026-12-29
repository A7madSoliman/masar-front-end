import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { AuthPageShell } from "@/features/auth/auth-card-shell";
import { Login } from "@/features/auth/login";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/login">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const { auth } = await getMessages({ locale });

  return {
    title: auth.login.metaTitle,
    description: auth.login.metaDescription,
    alternates: getLocaleAlternates(locale, "/login"),
    robots: { index: false, follow: false },
  };
}

export default async function LoginPage({
  params,
}: PageProps<"/[locale]/login">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const { auth } = await getMessages({ locale });

  return (
    <AuthPageShell>
      <Login labels={auth} locale={locale} />
    </AuthPageShell>
  );
}
