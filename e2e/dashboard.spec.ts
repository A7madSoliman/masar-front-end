import { expect, test } from "@playwright/test";
import { installAuthApiMock, MOCK_CORPORATE_USER } from "./helpers/auth-mock";

const LOCALES = ["ar", "en", "fr"] as const;

const PRIMARY_NAV = {
  ar: "التنقل الرئيسي",
  en: "Primary navigation",
  fr: "Navigation principale",
} as const;

test.describe("corporate workspace", () => {
  for (const locale of LOCALES) {
    test(`renders the ${locale} workspace without public chrome`, async ({
      page,
    }) => {
      await page.goto(`/${locale}/dashboard`);

      await expect(page.locator("main#main-content")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("contentinfo")).toHaveCount(0);
      await expect(
        page.getByRole("navigation", { name: PRIMARY_NAV[locale] }),
      ).toHaveCount(0);
      await expect(
        page.locator("[data-workspace-nav-item='overview']"),
      ).toBeVisible();
    });
  }

  test("signs out to the localized login page", async ({ page }) => {
    const authMock = await installAuthApiMock(page, {
      initialUser: MOCK_CORPORATE_USER,
    });
    await page.goto("/en/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();

    await expect(page).toHaveURL(/\/en\/login$/);
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(authMock.getCurrentUser()).toBeNull();
  });

  test("scopes admin and employee views", async ({ page }) => {
    await page.goto("/en/dashboard");

    const navItems = page.locator("aside [data-workspace-nav-item]");
    await expect(navItems).toHaveCount(4);
    await expect(page.locator("[data-kpi-card]")).toHaveCount(4);
    await expect(page.locator("[data-trip-row]")).toHaveCount(10);
    await expect(page.getByText("In progress").first()).toBeVisible();

    await page.locator("aside [data-role-option='employee']").click();

    await expect(navItems).toHaveCount(2);
    await expect(page.locator("[data-kpi-card]")).toHaveCount(3);
    await expect(page.locator("[data-trip-row]")).toHaveCount(3);
    await expect(
      page.locator("[data-workspace-nav-item='expenses']"),
    ).toHaveCount(0);
    await expect(
      page.locator("[data-workspace-nav-item='members']"),
    ).toHaveCount(0);
  });

  test("creates a corporate booking context without leaking it to the URL or storage", async ({
    page,
  }) => {
    await page.goto("/en/dashboard");
    await page.locator("[data-create-trip]").click();

    await expect(page).toHaveURL(/\/en\/booking$/);
    const contextNotice = page.locator("[data-corporate-context]");
    await expect(contextNotice).toBeVisible();
    await expect(contextNotice).toContainText("Corporate booking");
    await expect(contextNotice).toContainText("Nukhba Executive Group");

    const url = new URL(page.url());
    expect(url.search).toBe("");
    expect(url.hash).toBe("");

    const storage = await page.evaluate(() => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
    }));
    expect(storage).toEqual({ local: 0, session: 0 });
  });

  for (const locale of LOCALES) {
    test(`opens and closes the mobile drawer without overflow (${locale})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(`/${locale}/dashboard`);

      const trigger = page.locator("[data-workspace-menu-trigger]");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      expect(
        await page.evaluate(() => {
          const openDialog = document.querySelector("dialog[open]");
          return Boolean(
            openDialog && openDialog.contains(document.activeElement),
          );
        }),
      ).toBe(true);

      const panelBox = await page
        .locator("dialog[open] > div")
        .first()
        .boundingBox();
      expect(panelBox).not.toBeNull();
      if (locale === "ar") {
        // The drawer starts on the inline-start edge, which is the right in RTL.
        expect(panelBox!.x + panelBox!.width).toBeGreaterThan(370);
      } else {
        expect(panelBox!.x).toBeLessThan(5);
      }

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");

      const fits = await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      );
      expect(fits).toBe(true);
    });
  }

  for (const locale of LOCALES) {
    test(`keeps public chrome on the localized 404 (${locale})`, async ({
      page,
    }) => {
      const response = await page.goto(`/${locale}/missing-workspace-route`);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: PRIMARY_NAV[locale] }),
      ).toBeVisible();
      await expect(page.locator("main#main-content")).toBeVisible();
    });
  }
});
