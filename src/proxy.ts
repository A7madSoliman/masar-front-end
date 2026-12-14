import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { LOCALE_COOKIE_NAME, routing } from "@/lib/i18n/routing";

const handleI18nRouting = createMiddleware(routing);

function hasSupportedLocalePrefix(pathname: string): boolean {
  return routing.locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!hasSupportedLocalePrefix(pathname)) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;

    if (hasLocale(routing.locales, cookieLocale)) {
      const targetPath =
        pathname === "/" ? `/${cookieLocale}` : `/${cookieLocale}${pathname}`;
      const redirectUrl = new URL(`${targetPath}${search}`, request.url);
      return NextResponse.redirect(redirectUrl);
    }
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
