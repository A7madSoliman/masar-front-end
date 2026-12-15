import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import "@/app/globals.css";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MarketingMotionProvider } from "@/features/marketing/components/motion-primitives";
import { fontVariablesClassName } from "@/lib/fonts";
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

  const tCommon = await getTranslations("common");
  const dir = getLocaleDirection(locale);

  return (
    <html lang={locale} dir={dir} className={fontVariablesClassName}>
      <body className="flex min-h-dvh flex-col bg-canvas text-foreground">
        <noscript>
          <style>{`main [style*="opacity"] { opacity: 1 !important; transform: none !important; }`}</style>
        </noscript>
        <NextIntlClientProvider messages={null}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-xs)] focus:bg-brand-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-brand-ink focus:shadow-[var(--shadow-cta)]"
          >
            {tCommon("skipToContent")}
          </a>

          <SiteHeader />

          <MarketingMotionProvider>
            <div className="flex-1">{children}</div>
          </MarketingMotionProvider>

          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
