import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import "@/app/globals.css";
import { AuthSessionProvider } from "@/features/auth/session-context";
import { BOOKING_DRAFT_INLINE_SCRIPT } from "@/features/booking/model/draft-storage";
import { AUTH_HINT_INLINE_SCRIPT } from "@/lib/auth/auth-hint";
import { fontVariablesClassName } from "@/lib/fonts";
import {
  getLocaleDirection,
  routing,
  type AppLocale,
} from "@/lib/i18n/routing";
import { getSiteUrl } from "@/lib/site-url";

const OPEN_GRAPH_LOCALE: Record<AppLocale, string> = {
  ar: "ar_EG",
  en: "en_US",
  fr: "fr_FR",
};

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
  const ogLocale = OPEN_GRAPH_LOCALE[locale];
  const alternateLocale = routing.locales
    .filter((candidate) => candidate !== locale)
    .map((candidate) => OPEN_GRAPH_LOCALE[candidate]);

  return {
    metadataBase: new URL(getSiteUrl()),
    title: {
      default: t("title"),
      template: `%s | ${t("brand")}`,
    },
    description: t("description"),
    openGraph: {
      type: "website",
      siteName: t("brand"),
      title: t("title"),
      description: t("description"),
      locale: ogLocale,
      alternateLocale,
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: t("title"),
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: ["/opengraph-image"],
    },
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
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={fontVariablesClassName}
    >
      <head>
        <script
          id="masar-auth-hint-init"
          dangerouslySetInnerHTML={{ __html: AUTH_HINT_INLINE_SCRIPT }}
        />
        <script
          id="masar-booking-draft-init"
          dangerouslySetInnerHTML={{ __html: BOOKING_DRAFT_INLINE_SCRIPT }}
        />
      </head>
      <body className="flex min-h-dvh flex-col bg-canvas text-foreground">
        <noscript>
          <style>{`main [style*="opacity"] { opacity: 1 !important; transform: none !important; }`}</style>
        </noscript>
        <NextIntlClientProvider messages={null}>
          <AuthSessionProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-xs)] focus:bg-brand-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-brand-ink focus:shadow-[var(--shadow-cta)]"
            >
              {tCommon("skipToContent")}
            </a>

            {children}
          </AuthSessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
