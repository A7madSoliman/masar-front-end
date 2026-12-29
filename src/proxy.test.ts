import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n/routing";
import { config, proxy } from "@/proxy";

describe("locale proxy routing and persistence", () => {
  it("defaults unprefixed requests to Arabic even with English Accept-Language", () => {
    const request = new NextRequest("http://localhost:3000/", {
      headers: { "accept-language": "en-US,fr;q=0.9" },
    });

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/ar");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("uses a valid stored NEXT_LOCALE cookie on unprefixed requests and preserves query parameters", () => {
    const request = new NextRequest(
      "http://localhost:3000/?tab=vip&tag=a&tag=b",
      {
        headers: {
          cookie: `${LOCALE_COOKIE_NAME}=en`,
          "accept-language": "fr-FR",
        },
      },
    );

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/en?tab=vip&tag=a&tag=b",
    );
  });

  it("falls back to Arabic when the stored cookie is unsupported", () => {
    const request = new NextRequest("http://localhost:3000/", {
      headers: { cookie: `${LOCALE_COOKIE_NAME}=de` },
    });

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/ar");
  });

  it("redirects unsupported locale paths once without creating redirect loops", () => {
    const withoutCookie = proxy(
      new NextRequest("http://localhost:3000/de/about?ref=1"),
    );
    expect(withoutCookie.status).toBe(307);
    expect(withoutCookie.headers.get("location")).toBe(
      "http://localhost:3000/ar/de/about?ref=1",
    );

    const withFrenchCookie = proxy(
      new NextRequest("http://localhost:3000/de/about?ref=1", {
        headers: { cookie: `${LOCALE_COOKIE_NAME}=fr` },
      }),
    );
    expect(withFrenchCookie.status).toBe(307);
    expect(withFrenchCookie.headers.get("location")).toBe(
      "http://localhost:3000/fr/de/about?ref=1",
    );
  });

  it("honors explicit locale document visits and persists NEXT_LOCALE securely", () => {
    const httpRequest = new NextRequest("http://localhost:3000/en", {
      headers: {
        "sec-fetch-dest": "document",
        cookie: `${LOCALE_COOKIE_NAME}=fr`,
      },
    });
    const httpResponse = proxy(httpRequest);
    const httpCookie = httpResponse.cookies.get(LOCALE_COOKIE_NAME);

    expect(httpResponse.status).toBe(200);
    expect(httpCookie).toMatchObject({
      name: LOCALE_COOKIE_NAME,
      value: "en",
      path: "/",
      maxAge: 31_536_000,
      sameSite: "lax",
      httpOnly: true,
      secure: false,
    });
    expect(httpCookie?.domain).toBeUndefined();
    expect(httpResponse.headers.get("cache-control")).toBe("private, no-store");

    const httpsRequest = new NextRequest("https://example.test/en", {
      headers: { "sec-fetch-dest": "document" },
    });
    const httpsResponse = proxy(httpsRequest);
    expect(httpsResponse.cookies.get(LOCALE_COOKIE_NAME)?.secure).toBe(true);
  });

  it("writes the cookie on HTML accept fallback when sec-fetch-dest is absent", () => {
    const request = new NextRequest("http://localhost:3000/fr", {
      headers: { accept: "text/html,application/xhtml+xml" },
    });

    const response = proxy(request);

    expect(response.cookies.get(LOCALE_COOKIE_NAME)?.value).toBe("fr");
  });

  it("does not overwrite NEXT_LOCALE on non-GET, non-document, matching, or prefetch requests", () => {
    const cases = [
      new NextRequest("http://localhost:3000/en", {
        method: "POST",
        headers: { "sec-fetch-dest": "document" },
      }),
      new NextRequest("http://localhost:3000/en", {
        headers: { "sec-fetch-dest": "empty", accept: "text/html" },
      }),
      new NextRequest("http://localhost:3000/en", {
        headers: { "sec-fetch-dest": "document", purpose: "prefetch" },
      }),
      new NextRequest("http://localhost:3000/en", {
        headers: { "sec-fetch-dest": "document", "sec-purpose": "prefetch" },
      }),
      new NextRequest("http://localhost:3000/en", {
        headers: { accept: "application/json" },
      }),
      new NextRequest("http://localhost:3000/en", {
        headers: {
          "sec-fetch-dest": "document",
          cookie: `${LOCALE_COOKIE_NAME}=en`,
        },
      }),
    ];

    for (const request of cases) {
      const response = proxy(request);
      expect(response.cookies.get(LOCALE_COOKIE_NAME)).toBeUndefined();
    }
  });

  it("derives secure cookie flag from the first x-forwarded-proto value", () => {
    const proxiedHttps = new NextRequest("http://127.0.0.1:3000/en", {
      headers: {
        "sec-fetch-dest": "document",
        "x-forwarded-proto": "https, http",
      },
    });
    expect(proxy(proxiedHttps).cookies.get(LOCALE_COOKIE_NAME)?.secure).toBe(
      true,
    );

    const proxiedHttp = new NextRequest("http://127.0.0.1:3000/en", {
      headers: {
        "sec-fetch-dest": "document",
        "x-forwarded-proto": "http, https",
      },
    });
    expect(proxy(proxiedHttp).cookies.get(LOCALE_COOKIE_NAME)?.secure).toBe(
      false,
    );
  });

  it("excludes /health, /ready, /opengraph-image, and /api at segment boundaries", () => {
    const pattern = new RegExp(`^${config.matcher[0]}$`);
    const excluded = [
      "/health",
      "/health/",
      "/ready",
      "/ready/",
      "/opengraph-image",
      "/opengraph-image/",
      "/api/v1/auth/me",
      "/sitemap.xml",
      "/robots.txt",
    ];
    for (const path of excluded) {
      expect(pattern.test(path), `Expected ${path} to be excluded`).toBe(false);
    }

    const included = [
      "/",
      "/ar",
      "/en/login",
      "/health-check",
      "/readyz",
      "/opengraph-image-custom",
    ];
    for (const path of included) {
      expect(pattern.test(path), `Expected ${path} to be matched`).toBe(true);
    }
  });
});
