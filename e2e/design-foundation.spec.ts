import { expect, test } from "@playwright/test";

test.describe("Design foundation", () => {
  test("serves the MASAR SVG favicon and applies obsidian theme and locale fonts", async ({
    page,
  }) => {
    await page.goto("/ar");

    const iconHref = await page
      .locator('link[rel="icon"]')
      .first()
      .getAttribute("href");
    expect(iconHref).toBeTruthy();

    if (iconHref) {
      const iconResponse = await page.request.get(iconHref);
      expect(iconResponse.status()).toBe(200);
    }

    const arStyles = await page.evaluate(() => {
      const bodyStyles = getComputedStyle(document.body);
      const htmlStyles = getComputedStyle(document.documentElement);
      return {
        backgroundColor: bodyStyles.backgroundColor,
        brandPrimary: htmlStyles
          .getPropertyValue("--color-brand-primary")
          .trim(),
        fontSans: bodyStyles.fontFamily,
      };
    });

    expect(arStyles.backgroundColor).toBe("rgb(0, 0, 0)");
    expect(arStyles.brandPrimary).toBe("#dbb882");
    expect(arStyles.fontSans.toLowerCase()).toContain("ibm plex sans arabic");

    await page.goto("/en");
    const enStyles = await page.evaluate(() => ({
      fontSans: getComputedStyle(document.body).fontFamily,
      headingFont: getComputedStyle(document.querySelector("h1") as HTMLElement)
        .fontFamily,
    }));
    expect(enStyles.fontSans.toLowerCase()).toContain("dm sans");
    expect(enStyles.headingFont.toLowerCase()).toContain("baskervville");

    await page.goto("/fr");
    await expect(page.locator('nav a[lang="ar"]')).toHaveCSS(
      "font-family",
      /IBM Plex Sans Arabic/i,
    );
    await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(0);
    const frFont = await page.evaluate(
      () => getComputedStyle(document.body).fontFamily,
    );
    expect(frFont.toLowerCase()).toContain("dm sans");
  });

  test("supports keyboard skip link, focus visibility and reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/ar");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", {
      name: "تخطي إلى المحتوى الرئيسي",
    });
    await expect(skipLink).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();

    const headingOpacity = await page
      .getByRole("heading", { level: 1 })
      .evaluate((el) => getComputedStyle(el).opacity);
    expect(headingOpacity).toBe("1");

    await page.locator("header summary").press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const englishLink = page.getByRole("link", { name: "English" });
    await expect(englishLink).toBeFocused();
    const outlineStyle = await englishLink.evaluate(
      (el) => getComputedStyle(el).outlineStyle,
    );
    expect(outlineStyle).not.toBe("none");
  });

  test("avoids horizontal overflow across desktop, tablet and mobile viewports", async ({
    page,
  }) => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ];

    for (const locale of ["ar", "en", "fr"]) {
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await page.goto(`/${locale}`);
        const hasOverflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(
          hasOverflow,
          `Unexpected horizontal overflow on /${locale} at ${viewport.width}x${viewport.height}`,
        ).toBe(false);
      }
    }
  });

  test("keeps the development-only design specimen unavailable in production", async ({
    page,
  }) => {
    for (const locale of ["ar", "en", "fr"]) {
      const response = await page.goto(`/${locale}/design-system`);
      expect(response?.status()).toBe(404);
    }
  });
});
