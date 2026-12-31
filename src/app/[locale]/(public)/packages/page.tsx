import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound, permanentRedirect } from "next/navigation";
import { routing } from "@/lib/i18n/routing";

export default async function PackagesRedirectPage({
  params,
}: PageProps<"/[locale]/packages">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  permanentRedirect(`/${locale}#packages`);
}
