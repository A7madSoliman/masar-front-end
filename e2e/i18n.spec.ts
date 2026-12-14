import { expect, test } from "@playwright/test";

test.describe("Internationalization foundation", () => {
  test("defaults first-time visitors to Arabic RTL regardless of browser language", async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: "en-US" });
    const page = await context.newPage();

    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    expect(response?.headers()["x-powered-by"]).toBeUndefined();
    await expect(page).toHaveURL(/\/ar$/);

    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "ar");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("مَسَار");

    const cookies = await context.cookies();
    const localeCookie = cookies.find(
      (cookie) => cookie.name === "NEXT_LOCALE",
    );
    expect(localeCookie).toMatchObject({
      value: "ar",
      httpOnly: true,
      sameSite: "Lax",
    });

    await context.close();
  });

  test("renders all three locales with localized direction and metadata", async ({
    page,
  }) => {
    const cases = [
      {
        locale: "ar",
        dir: "rtl",
        title: "مَسَار",
        heading: "مَسَار",
        description:
          "منصة مَسَار للتنقل الفاخر وخدمات السائقين التنفيذيين للأفراد والشركات.",
      },
      {
        locale: "en",
        dir: "ltr",
        title: "MASAR",
        heading: "MASAR",
        description:
          "MASAR premium mobility and executive chauffeur services for individual and corporate clients.",
      },
      {
        locale: "fr",
        dir: "ltr",
        title: "MASAR",
        heading: "MASAR",
        description:
          "MASAR, plateforme de mobilité premium et services de chauffeur exécutif pour particuliers et entreprises.",
      },
    ];

    for (const item of cases) {
      await page.goto(`/${item.locale}`);
      await expect(page.locator("html")).toHaveAttribute("lang", item.locale);
      await expect(page.locator("html")).toHaveAttribute("dir", item.dir);
      await expect(page).toHaveTitle(item.title);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        item.heading,
      );
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        item.description,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `/${item.locale}`,
      );
      await expect(
        page.locator('link[rel="alternate"][hreflang="ar"]'),
      ).toHaveAttribute("href", "/ar");
      await expect(
        page.locator('link[rel="alternate"][hreflang="en"]'),
      ).toHaveAttribute("href", "/en");
      await expect(
        page.locator('link[rel="alternate"][hreflang="fr"]'),
      ).toHaveAttribute("href", "/fr");
      await expect(
        page.locator('link[rel="alternate"][hreflang="x-default"]'),
      ).toHaveAttribute("href", "/ar");
    }
  });

  test("switches languages preserving query and hash and persists preference", async ({
    page,
    context,
  }) => {
    await page.goto("/ar?tab=vip&tag=a&tag=b#details");

    await expect(
      page.getByRole("navigation", { name: "اختر اللغة" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "العربية" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.getByRole("link", { name: "English" }).click();

    await expect(page).toHaveURL(/\/en\?tab=vip&tag=a&tag=b#details$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("link", { name: "English" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    let cookies = await context.cookies();
    expect(
      cookies.find((cookie) => cookie.name === "NEXT_LOCALE"),
    ).toMatchObject({
      value: "en",
      httpOnly: true,
    });

    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);

    await page.getByRole("link", { name: "Français" }).click();
    await expect(page).toHaveURL(/\/fr$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

    cookies = await context.cookies();
    expect(cookies.find((cookie) => cookie.name === "NEXT_LOCALE")?.value).toBe(
      "fr",
    );

    // Explicit supported locale URLs stay accessible despite stored French preference.
    await page.goto("/en");
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });

  test("redirects unsupported locales once without loops and renders localized 404 recovery", async ({
    browser,
  }) => {
    // First-time visitor without preference lands on localized Arabic 404.
    const freshContext = await browser.newContext({ locale: "en-US" });
    const freshPage = await freshContext.newPage();

    const arNotFound = await freshPage.goto("/de/unknown");
    expect(arNotFound?.status()).toBe(404);
    await expect(freshPage).toHaveURL(/\/ar\/de\/unknown$/);
    await expect(freshPage).toHaveTitle("الصفحة غير موجودة | مَسَار");
    await expect(freshPage.getByRole("heading", { level: 1 })).toHaveText(
      "الصفحة غير موجودة",
    );
    await freshPage.getByRole("link", { name: "العودة إلى الرئيسية" }).click();
    await expect(freshPage).toHaveURL(/\/ar$/);
    await freshContext.close();

    // Visitor with persisted English preference redirects once to /en/de and recovers to /en.
    const enContext = await browser.newContext();
    const enPage = await enContext.newPage();
    await enPage.goto("/en");

    const singleHop = await enContext.request.get("/de", { maxRedirects: 0 });
    expect(singleHop.status()).toBe(307);
    expect(singleHop.headers()["location"]).toMatch(/\/en\/de$/);
    expect(singleHop.headers()["cache-control"]).toContain("private, no-store");

    const enNotFound = await enPage.goto("/de");
    expect(enNotFound?.status()).toBe(404);
    await expect(enPage).toHaveURL(/\/en\/de$/);
    await expect(enPage).toHaveTitle("Page not found | MASAR");
    await expect(enPage.getByRole("heading", { level: 1 })).toHaveText(
      "Page not found",
    );

    await enPage.getByRole("link", { name: "Return to home" }).click();
    await expect(enPage).toHaveURL(/\/en$/);
    await enContext.close();
  });
});
