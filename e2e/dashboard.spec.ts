import { expect, test } from "@playwright/test";
import en from "../messages/en.json";
import {
  E2E_ADMIN_USER,
  E2E_EMPLOYEE_USER,
  E2E_MULTI_ORG_USER,
  E2E_NO_ORG_USER,
  E2E_ORG_PRIMARY_ID,
  E2E_ORG_SECONDARY_ID,
  E2E_VALID_INVITE_TOKEN,
  setupCorporateSession,
} from "./helpers/corporate-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

const LOCALES = ["ar", "en", "fr"] as const;

const PRIMARY_NAV = {
  ar: "التنقل الرئيسي",
  en: "Primary navigation",
  fr: "Navigation principale",
} as const;

test.describe("corporate workspace", () => {
  test.beforeEach(async ({ page }) => {
    await installMockGoogleGsi(page);
  });

  test("redirects unauthenticated visitors to login without calling corporate endpoints", async ({
    page,
  }) => {
    const { corporateMock } = await setupCorporateSession(page, null);
    await page.goto("/en/dashboard");

    await expect(page).toHaveURL(/\/en\/login$/);
    expect(corporateMock.getRecordedRequests()).toHaveLength(0);
  });

  test("renders the calm no-access state for authenticated users with zero corporate memberships", async ({
    page,
  }) => {
    const { corporateMock } = await setupCorporateSession(
      page,
      E2E_NO_ORG_USER,
    );
    await page.goto("/en/dashboard");

    await expect(page.locator("[data-corporate-no-access]")).toBeVisible();
    await expect(
      page.locator("[data-no-access-accept-invite]"),
    ).toHaveAttribute("href", /\/en\/dashboard\/accept-invite$/);
    await expect(
      page.locator("[data-no-access-personal-account]"),
    ).toHaveAttribute("href", /\/en\/account$/);
    expect(corporateMock.getRecordedRequests()).toHaveLength(0);
  });

  for (const locale of LOCALES) {
    test(`renders the ${locale} admin workspace without public chrome or org header for single-org members`, async ({
      page,
    }) => {
      const { corporateMock } = await setupCorporateSession(
        page,
        E2E_ADMIN_USER,
      );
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
      await expect(page.locator("[data-kpi-card]")).toHaveCount(4);
      await expect(page.locator("[data-trip-row]")).toHaveCount(10);
      await expect(page.locator("aside [data-org-switcher]")).toHaveCount(0);
      await expect(
        page.locator("aside [data-workspace-personal-link]"),
      ).toHaveAttribute("href", new RegExp(`/${locale}/account$`));

      const requests = corporateMock.getRecordedRequests();
      expect(requests.length).toBeGreaterThan(0);
      for (const req of requests) {
        expect(req.orgHeader).toBeNull();
      }
    });
  }

  test("signs out to the localized login page", async ({ page }) => {
    const { authMock } = await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.goto("/en/dashboard");
    await expect(page.locator("[data-kpi-card]")).toHaveCount(4);
    await page.locator("aside [data-workspace-sign-out]").click();

    await expect(page).toHaveURL(/\/en\/login$/);
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(authMock.getCurrentUser()).toBeNull();
  });

  test("scopes employee views without financial KPIs or admin navigation", async ({
    page,
  }) => {
    const { corporateMock } = await setupCorporateSession(
      page,
      E2E_EMPLOYEE_USER,
    );
    await page.goto("/en/dashboard");

    const navItems = page.locator("aside [data-workspace-nav-item]");
    await expect(navItems).toHaveCount(2);
    await expect(page.locator("[data-kpi-card]")).toHaveCount(3);
    await expect(page.locator("[data-kpi-card='spend']")).toHaveCount(0);
    await expect(page.locator("[data-trip-row]")).toHaveCount(3);
    await expect(
      page.locator("[data-workspace-nav-item='expenses']"),
    ).toHaveCount(0);
    await expect(
      page.locator("[data-workspace-nav-item='members']"),
    ).toHaveCount(0);

    const adminCalls = corporateMock
      .getRecordedRequests()
      .filter(
        (req) =>
          req.path.includes("/statements") || req.path.includes("/members"),
      );
    expect(adminCalls).toHaveLength(0);
  });

  test("switches organizations for multi-org members with X-Organization-Id and zero storage writes", async ({
    page,
  }) => {
    const { corporateMock } = await setupCorporateSession(
      page,
      E2E_MULTI_ORG_USER,
    );
    await page.goto("/en/dashboard");

    const switcher = page.locator("aside [data-org-switcher]");
    await expect(switcher).toBeVisible();
    await expect(switcher).toHaveValue(E2E_ORG_PRIMARY_ID);
    await expect(page.locator("aside [data-workspace-nav-item]")).toHaveCount(
      4,
    );
    await expect(page.locator("[data-kpi-card]")).toHaveCount(4);
    await expect(page.locator("[data-trip-row]")).toHaveCount(10);

    expect(
      corporateMock
        .getRecordedRequests()
        .some(
          (req) =>
            req.path.endsWith("/overview") &&
            req.orgHeader === E2E_ORG_PRIMARY_ID,
        ),
    ).toBe(true);

    corporateMock.clearRecordedRequests();
    await switcher.selectOption(E2E_ORG_SECONDARY_ID);

    await expect(switcher).toHaveValue(E2E_ORG_SECONDARY_ID);
    await expect(page.locator("aside [data-workspace-nav-item]")).toHaveCount(
      2,
    );
    await expect(page.locator("[data-kpi-card]")).toHaveCount(3);
    await expect(page.locator("[data-trip-row]")).toHaveCount(1);
    await expect(page.locator("[data-trip-row]").first()).toContainText(
      "MSR-20261219-0101",
    );

    expect(
      corporateMock
        .getRecordedRequests()
        .some(
          (req) =>
            req.path.endsWith("/overview") &&
            req.orgHeader === E2E_ORG_SECONDARY_ID,
        ),
    ).toBe(true);

    const url = new URL(page.url());
    expect(url.search).toBe("");
    const storage = await page.evaluate(() => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
    }));
    expect(storage).toEqual({ local: 0, session: 0 });
  });

  test("creates a corporate booking context without leaking it to the URL or storage", async ({
    page,
  }) => {
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.goto("/en/dashboard");
    await expect(page.locator("[data-kpi-card]")).toHaveCount(4);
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

  test("handles corporate invitation acceptance for unauthenticated, invalid, and valid ?token= links", async ({
    page,
  }) => {
    await setupCorporateSession(page, null);
    await page.goto("/en/dashboard/accept-invite");
    await expect(
      page.locator("[data-invite-accept-auth-required]"),
    ).toBeVisible();
    await expect(page.locator("[data-invite-accept-login]")).toHaveAttribute(
      "href",
      /\/en\/login$/,
    );

    const { authMock } = await setupCorporateSession(page, E2E_NO_ORG_USER);
    await page.goto("/en/dashboard/accept-invite");
    await expect(page.locator("[data-invite-accept-card]")).toBeVisible();

    const tokenInput = page.locator("[data-invite-token-input]");
    await tokenInput.fill("invalid-token-value");
    await page.locator("[data-invite-accept-submit]").click();
    await expect(tokenInput).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("[data-invite-accept-card]")).toContainText(
      en.dashboard.acceptInvite.errors.invalidOrExpired,
    );

    await page.goto(
      `/en/dashboard/accept-invite?token=${E2E_VALID_INVITE_TOKEN}`,
    );
    await expect(tokenInput).toHaveValue(E2E_VALID_INVITE_TOKEN);
    await expect.poll(() => new URL(page.url()).search).toBe("");

    const storageBefore = await page.evaluate(() => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
    }));
    expect(storageBefore).toEqual({ local: 0, session: 0 });

    await page.locator("[data-invite-accept-submit]").click();
    await expect(page).toHaveURL(/\/en\/dashboard$/);
    await expect(page.locator("[data-corporate-overview]")).toBeVisible();
    await expect(page.locator("[data-kpi-card]")).toHaveCount(3);
    expect(authMock.getCurrentUser()?.memberships).toHaveLength(1);
  });

  for (const locale of LOCALES) {
    test(`opens and closes the mobile drawer without overflow (${locale})`, async ({
      page,
    }) => {
      await setupCorporateSession(page, E2E_ADMIN_USER);
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(`/${locale}/dashboard`);
      await expect(page.locator("[data-corporate-overview]")).toBeVisible();

      const trigger = page.locator("[data-workspace-menu-trigger]");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      const triggerBox = await trigger.boundingBox();
      expect(triggerBox).not.toBeNull();
      expect(triggerBox!.width).toBeGreaterThanOrEqual(44);
      expect(triggerBox!.height).toBeGreaterThanOrEqual(44);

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
