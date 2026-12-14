import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import "@/app/globals.css";
import { BrandMark } from "@/components/layout/brand-mark";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Container } from "@/components/ui/container";
import { fontVariablesClassName } from "@/lib/fonts";
import { Link } from "@/lib/i18n/navigation";
import { getLocaleDirection, routing } from "@/lib/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    title: {
      default: t("title"),
      template: `%s | ${t("brand")}`,
    },
    description: t("description"),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const [tCommon, tMeta, tSwitcher] = await Promise.all([
    getTranslations("common"),
    getTranslations("metadata"),
    getTranslations("languageSwitcher"),
  ]);
  const dir = getLocaleDirection(locale);

  return (
    <html lang={locale} dir={dir} className={fontVariablesClassName}>
      <body className="flex min-h-dvh flex-col bg-canvas text-foreground">
        <NextIntlClientProvider messages={null}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-xs)] focus:bg-brand-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-brand-ink focus:shadow-[var(--shadow-cta)]"
          >
            {tCommon("skipToContent")}
          </a>

          <header className="border-b border-border bg-canvas/95">
            <Container
              as="div"
              className="flex flex-wrap items-center justify-between gap-4 py-4"
            >
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-xs)] py-1 transition-opacity duration-[var(--duration-fast)] hover:opacity-90"
              >
                <BrandMark brand={tMeta("brand")} />
              </Link>
              <LanguageSwitcher label={tSwitcher("label")} />
            </Container>
          </header>

          <div className="flex-1">{children}</div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
