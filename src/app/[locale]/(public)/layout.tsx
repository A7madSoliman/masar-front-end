import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MarketingMotionProvider } from "@/components/ui/motion-primitives";
import { routing } from "@/lib/i18n/routing";

/**
 * Public marketing, authentication and booking chrome.
 * Keeps the workspace route group free of the site header and footer.
 */
export default async function PublicLayout({
  children,
  params,
}: LayoutProps<"/[locale]"> & { children: ReactNode }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <>
      <SiteHeader />
      <MarketingMotionProvider>
        <div className="flex-1">{children}</div>
      </MarketingMotionProvider>
      <SiteFooter />
    </>
  );
}
