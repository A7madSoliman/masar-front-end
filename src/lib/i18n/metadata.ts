import type { Metadata } from "next";
import type { AppLocale } from "./routing";
import { routing } from "./routing";

function normalizePathname(pathname: string): string {
  if (pathname === "/" || pathname === "") {
    return "";
  }

  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

export function getLocaleAlternates(
  locale: AppLocale,
  pathname = "/",
): NonNullable<Metadata["alternates"]> {
  const suffix = normalizePathname(pathname);
  const languages = Object.fromEntries(
    routing.locales.map((targetLocale) => [
      targetLocale,
      `/${targetLocale}${suffix}`,
    ]),
  );

  return {
    canonical: `/${locale}${suffix}`,
    languages: {
      ...languages,
      "x-default": `/${routing.defaultLocale}${suffix}`,
    },
  };
}
