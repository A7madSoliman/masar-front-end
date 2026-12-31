import { expect, test } from "@playwright/test";
import { getSiteUrl } from "../src/lib/site-url";

test.use({ locale: "en-US" });

test.describe("Internationalization foundation", () => {
  test("defaults first-time visitors to Arabic RTL regardless of browser language", async ({
    context,
    page,
  }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    expect(response?.headers()["x-powered-by"]).toBeUndefined();
    await expect(page).toHaveURL(/\/ar$/);

    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "ar");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "نحوّل زحمة القاهرة إلى راحة واستثمار",
    );

    const cookies = await context.cookies();
    const localeCookie = cookies.find(
      (cookie) => cookie.name === "NEXT_LOCALE",
    );
    expect(localeCookie).toMatchObject({
      value: "ar",
      httpOnly: true,
      sameSite: "Lax",
    });
  });

  test("renders all three locales with localized direction and metadata", async ({
    page,
  }) => {
    const cases = [
      {
        locale: "ar",
        dir: "rtl",
        title: "مَسَار — خدمات السائقين التنفيذيين والتنقل الفاخر",
        heading: "نحوّل زحمة القاهرة إلى راحة واستثمار",
        description:
          "منصة مَسَار للتنقل الفاخر وخدمات السائقين التنفيذيين للأفراد والشركات في القاهرة وباريس.",
      },
      {
        locale: "en",
        dir: "ltr",
        title: "MASAR — Executive Chauffeur & Luxury Mobility",
        heading: "Transforming Cairo Traffic Into Calm & Focus",
        description:
          "MASAR executive chauffeur and luxury mobility services for individuals and corporate clients across Cairo and Paris.",
      },
      {
        locale: "fr",
        dir: "ltr",
        title: "MASAR — Chauffeur Exécutif & Mobilité de Prestige",
        heading: "Transformez le trafic du Caire en sérénité",
        description:
          "MASAR, services de chauffeur exécutif et mobilité premium pour particuliers et entreprises au Caire et à Paris.",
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
      const siteUrl = getSiteUrl();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `${siteUrl}/${item.locale}`,
      );
      await expect(
        page.locator('link[rel="alternate"][hreflang="ar"]'),
      ).toHaveAttribute("href", `${siteUrl}/ar`);
      await expect(
        page.locator('link[rel="alternate"][hreflang="en"]'),
      ).toHaveAttribute("href", `${siteUrl}/en`);
      await expect(
        page.locator('link[rel="alternate"][hreflang="fr"]'),
      ).toHaveAttribute("href", `${siteUrl}/fr`);
      await expect(
        page.locator('link[rel="alternate"][hreflang="x-default"]'),
      ).toHaveAttribute("href", `${siteUrl}/ar`);
    }
  });

  test("switches languages preserving query and hash and persists preference", async ({
    page,
    context,
  }) => {
    await page.goto("/ar?tab=vip&tag=a&tag=b#details");

    await expect(page.locator("header summary")).toContainText("العربية");
    await page.locator("header summary").click();
    await expect(
      page.getByRole("navigation", { name: "اختر اللغة" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "العربية" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const english = page.getByRole("link", { name: "English" });
    await expect(english).toHaveAttribute(
      "href",
      "/en?tab=vip&tag=a&tag=b#details",
    );
    await english.click();

    await expect(page).toHaveURL(/\/en\?tab=vip&tag=a&tag=b#details$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("header summary")).toContainText("English");
    await page.locator("header summary").click();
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

    await page.locator("header summary").click();
    await page.getByRole("link", { name: "Français" }).click();
    await expect(page).toHaveURL(/\/fr$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("header summary")).toContainText("Français");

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
    page,
  }) => {
    const arNotFound = await page.goto("/de/unknown");
    expect(arNotFound?.status()).toBe(404);
    expect(arNotFound?.request().redirectedFrom()?.redirectedFrom()).toBeNull();
    await expect(page).toHaveURL(/\/ar\/de\/unknown$/);
    await expect(page).toHaveTitle("الصفحة غير موجودة | مَسَار");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "الصفحة غير موجودة",
    );
    await page.getByRole("link", { name: "العودة إلى الرئيسية" }).click();
    await expect(page).toHaveURL(/\/ar$/);
  });

  test("redirects once to the stored locale and recovers from a localized 404", async ({
    page,
    context,
  }) => {
    await page.goto("/en");

    const singleHop = await context.request.get("/de", { maxRedirects: 0 });
    expect(singleHop.status()).toBe(307);
    expect(singleHop.headers()["location"]).toMatch(/\/en\/de$/);
    expect(singleHop.headers()["cache-control"]).toContain("private, no-store");

    const enNotFound = await page.goto("/de");
    expect(enNotFound?.status()).toBe(404);
    expect(enNotFound?.request().redirectedFrom()?.redirectedFrom()).toBeNull();
    await expect(page).toHaveURL(/\/en\/de$/);
    await expect(page).toHaveTitle("Page not found | MASAR");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Page not found",
    );

    await page.getByRole("link", { name: "Return to home" }).click();
    await expect(page).toHaveURL(/\/en$/);
  });
});
