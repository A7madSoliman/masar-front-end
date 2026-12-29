import type { MetadataRoute } from "next";
import { routing } from "@/lib/i18n/routing";
import { getSiteUrl } from "@/lib/site-url";

export const PUBLIC_SITEMAP_PATHS = [
  "/",
  "/services",
  "/experience",
  "/corporate",
  "/about",
  "/contact",
  "/booking",
  "/privacy",
  "/terms",
] as const;

function buildLocalizedUrl(
  siteUrl: string,
  locale: string,
  pathname: string,
): string {
  return `${siteUrl}/${locale}${pathname === "/" ? "" : pathname}`;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const entries: MetadataRoute.Sitemap = [];

  for (const pathname of PUBLIC_SITEMAP_PATHS) {
    const languages = Object.fromEntries(
      routing.locales.map((targetLocale) => [
        targetLocale,
        buildLocalizedUrl(siteUrl, targetLocale, pathname),
      ]),
    );
    languages["x-default"] = buildLocalizedUrl(
      siteUrl,
      routing.defaultLocale,
      pathname,
    );

    const priority =
      pathname === "/"
        ? 1
        : pathname === "/privacy" || pathname === "/terms"
          ? 0.4
          : pathname === "/booking"
            ? 0.9
            : 0.8;

    const changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] =
      pathname === "/privacy" || pathname === "/terms" ? "yearly" : "weekly";

    for (const locale of routing.locales) {
      entries.push({
        url: buildLocalizedUrl(siteUrl, locale, pathname),
        changeFrequency,
        priority,
        alternates: { languages },
      });
    }
  }

  return entries;
}
