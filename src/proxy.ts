import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_COOKIE_NAME,
  routing,
} from "@/lib/i18n/routing";

const handleI18nRouting = createMiddleware(routing);

export function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const prefix = url.pathname.split("/")[1]?.toLowerCase();
  const preference = request.cookies.get(LOCALE_COOKIE_NAME)?.value;

  if (!hasLocale(routing.locales, prefix)) {
    const locale = hasLocale(routing.locales, preference)
      ? preference
      : routing.defaultLocale;
    const target = url.clone();
    target.pathname = `/${locale}${url.pathname === "/" ? "" : url.pathname}`;
    return NextResponse.redirect(target, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const response = handleI18nRouting(request);
  const destination = request.headers.get("sec-fetch-dest");
  // Next strips internal Flight headers before Proxy. Use document signals instead.
  const isDocument =
    destination === "document" ||
    (!destination && request.headers.get("accept")?.includes("text/html"));
  const prefetch = ["purpose", "sec-purpose"].some((header) =>
    /^prefetch\b/i.test(request.headers.get(header) ?? ""),
  );

  if (
    request.method === "GET" &&
    isDocument &&
    !prefetch &&
    preference !== prefix
  ) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    response.cookies.set(LOCALE_COOKIE_NAME, prefix, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
      httpOnly: true,
      secure: url.protocol === "https:" || forwardedProto === "https",
    });
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!(?:api|trpc|_next|_vercel|health|ready|opengraph-image)(?:/|$)|.*\\.(?:ico|png|jpe?g|svg|webp|avif|gif|css|js|woff2?|txt|xml|webmanifest)$).*)",
  ],
};
