import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { AuthPageShell } from "@/features/auth/auth-card-shell";
import { Signup } from "@/features/auth/signup";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/signup">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const { auth } = await getMessages({ locale });
  return {
    title: auth.title,
    description: auth.description,
    alternates: getLocaleAlternates(locale, "/signup"),
    robots: { index: false, follow: false },
  };
}

export default async function SignupPage({
  params,
}: PageProps<"/[locale]/signup">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const { auth } = await getMessages({ locale });
  return (
    <AuthPageShell>
      <Signup labels={auth} locale={locale} />
    </AuthPageShell>
  );
}
