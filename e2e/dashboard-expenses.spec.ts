import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  E2E_ADMIN_USER,
  E2E_EMPLOYEE_USER,
  setupCorporateSession,
} from "./helpers/corporate-mock";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

async function expectCleanExpensesUrl(page: Page, locale: string, suffix = "") {
  const url = new URL(page.url());
  expect(url.pathname).toBe(`/${locale}/dashboard/expenses${suffix}`);
  expect(url.search).toBe("");
  expect(url.hash).toBe("");
  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });
}

async function expectNoHorizontalOverflow(page: Page) {
  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.clientWidth);
}

async function expectPeriodSelectLabelsToFit(page: Page) {
  const select = page.locator("[data-expense-period]");
  const values = await select
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    );
  expect(values.length).toBeGreaterThan(1);

  for (const value of values) {
    await select.selectOption(value);
    const fit = await select.evaluate((element) => {
      const control = element as HTMLSelectElement;
      const style = getComputedStyle(control);
      const context = document.createElement("canvas").getContext("2d");
      if (!context) {
        throw new Error("Canvas 2D context is unavailable");
      }
      context.font = style.font;
      const text = control.options[control.selectedIndex]?.text ?? "";
      const rect = control.getBoundingClientRect();
      return {
        text,
        textWidth: context.measureText(text).width,
        contentWidth:
          control.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight),
        paddingInlineEnd: parseFloat(style.paddingInlineEnd),
        left: rect.left,
        right: rect.right,
        viewportWidth: window.innerWidth,
      };
    });

    expect(
      fit.textWidth,
      `period option "${fit.text}" overflows its label area`,
    ).toBeLessThanOrEqual(fit.contentWidth + 0.5);
    expect(
      fit.paddingInlineEnd,
      `period option "${fit.text}" lacks trailing chevron clearance`,
    ).toBeGreaterThanOrEqual(40);
    expect(fit.left).toBeGreaterThanOrEqual(0);
    expect(fit.right).toBeLessThanOrEqual(fit.viewportWidth);
  }

  await select.selectOption("all");
}

async function openExpensesNavigation(page: Page, locale: string) {
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 1024) {
    await page.locator("[data-workspace-menu-trigger]").click();
    const drawer = page.locator("dialog[open]");
    await expect(drawer).toBeVisible();
    await drawer.locator("[data-workspace-nav-item='expenses'] a").click();
    await expect(drawer).toBeHidden();
  } else {
    await page.locator("aside [data-workspace-nav-item='expenses'] a").click();
  }
  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard/expenses$`));
}

for (const locale of LOCALES) {
  test(`reconciles Overview spend with Expenses across desktop and mobile in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.expenses;
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/dashboard`);

      const spend = page.locator("[data-kpi-card='spend']");
      await expect(spend).toBeVisible();
      const overviewSpend = (
        await spend.locator("bdi").first().textContent()
      )?.trim();
      expect(overviewSpend).toBeTruthy();

      await openExpensesNavigation(page, locale);

      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await expect(
        page.getByRole("heading", { level: 1, name: labels.title }),
      ).toBeVisible();
      await expect(page.locator("[data-expense-hero]")).toBeVisible();
      if (viewport.width >= 1024) {
        await expect(
          page.getByText(MESSAGES[locale].dashboard.shell.expensesSubtitle),
        ).toBeVisible();
        await expect(
          page.locator("[data-statement-row]").first(),
        ).toBeVisible();
        await expect(
          page.locator("[data-statement-card]").first(),
        ).toBeHidden();
      } else {
        await expect(
          page.locator("[data-statement-card]").first(),
        ).toBeVisible();
        await expect(page.locator("[data-statement-row]").first()).toBeHidden();
      }

      await expect(page.locator("[data-expense-paid-spend]")).toHaveText(
        overviewSpend ?? "",
      );
      await expect(page.locator("[data-statement-count]")).toHaveText("2");
      await expect(page.locator("[data-statement-row]")).toHaveCount(2);
      await expect(page.locator("[data-statement-card]")).toHaveCount(2);
      await expect(
        page.locator("[data-expense-hero]").getByRole("link", {
          name: labels.hero.viewStatement,
        }),
      ).toHaveAttribute(
        "href",
        new RegExp(`/${locale}/dashboard/expenses/STM-2026-12$`),
      );
      await expect(
        page.locator("[data-expense-hero]").getByRole("link", {
          name: labels.hero.viewAllTrips,
        }),
      ).toHaveAttribute("href", new RegExp(`/${locale}/dashboard/trips$`));

      await expectNoHorizontalOverflow(page);
      await expectCleanExpensesUrl(page, locale);
    }
  });

  test(`filters periods and server search without clipping labels or touching URL/storage in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.expenses;
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/dashboard/expenses`);

      const count = page.locator("[data-statement-count]");
      const period = page.locator("[data-expense-period]");
      const search = page.locator("[data-expense-search]");
      await expect(count).toHaveText("2");

      await expectPeriodSelectLabelsToFit(page);
      await expect(period).toHaveValue("all");
      await expectNoHorizontalOverflow(page);

      await period.selectOption("2026-11");
      await expect(count).toHaveText("1");
      await expect(page.locator("[data-statement-row]")).toHaveCount(1);
      await expect(page.locator("[data-statement-row]")).toContainText(
        "STM-2026-11",
      );
      await expectNoHorizontalOverflow(page);

      await page.locator("[data-expense-reset]").click();
      await expect(count).toHaveText("2");
      await expect(period).toHaveValue("all");

      // BE-006 matches statement IDs, YYYY-MM month strings, and English month labels.
      await search.fill("2026-11");
      await expect(count).toHaveText("1");
      await expect(page.locator("[data-statement-row]")).toContainText(
        "STM-2026-11",
      );

      await search.fill("stm-2026-12");
      await expect(count).toHaveText("1");
      await expect(page.locator("[data-statement-row]")).toContainText(
        "STM-2026-12",
      );

      await search.fill("no-such-statement");
      await expect(count).toHaveText("0");
      await expect(page.locator("[data-statement-row]")).toHaveCount(0);
      await expect(page.getByText(labels.noMatchesTitle)).toBeVisible();
      await page.locator("[data-expense-reset]").click();
      await expect(count).toHaveText("2");
      await expect(search).toHaveValue("");
      await expect(period).toHaveValue("all");

      await expectNoHorizontalOverflow(page);
      await expectCleanExpensesUrl(page, locale);
    }
  });

  test(`navigates monthly statements with individual receipts and reconciled totals in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.expenses;
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/${locale}/dashboard/expenses`);
    await expect(page.locator("[data-statement-row]")).toHaveCount(2);

    await page
      .locator("[data-statement-row]")
      .filter({ hasText: "STM-2026-12" })
      .getByRole("link")
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/${locale}/dashboard/expenses/STM-2026-12$`),
    );
    await expect(
      page.getByRole("heading", { level: 1, name: labels.detail.title }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: labels.detail.breadcrumbLabel }),
    ).toContainText(labels.detail.breadcrumbCurrent);
    await expect(page.locator("[data-statement-trip-row]")).toHaveCount(10);
    await expect(page.locator("[data-statement-trip-card]")).toHaveCount(10);
    await expect(
      page.locator("[data-statement-trip-row]").first(),
    ).toBeVisible();
    await expect(page.getByText("RCP-202612-0003").first()).toBeVisible();
    await expect(page.getByText("MSR-20261208-0003").first()).toBeVisible();
    await expect(page.getByText("123-456-789")).toBeVisible();

    const cancelledNote = page.locator("[data-statement-cancelled-note]");
    await expect(cancelledNote).toBeVisible();
    await expect(cancelledNote).toContainText(/120/);
    await expect(cancelledNote).toContainText(/1/);
    await expect(page.locator("[data-statement-total]")).toContainText(
      /2[\s,.\u00a0\u202f]050/,
    );
    await expect(
      page.getByRole("button", { name: labels.detail.print }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Pay now|Payer|ادفع الآن/i }),
    ).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await expectCleanExpensesUrl(page, locale, "/STM-2026-12");

    await page
      .getByRole("navigation", { name: labels.detail.breadcrumbLabel })
      .getByRole("link", { name: labels.title })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard/expenses$`));
    await expect(page.locator("[data-statement-row]")).toHaveCount(2);

    await page
      .locator("[data-statement-row]")
      .filter({ hasText: "STM-2026-11" })
      .getByRole("link")
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/${locale}/dashboard/expenses/STM-2026-11$`),
    );
    await expect(page.getByText(labels.cycle.closed).first()).toBeVisible();
    await expect(page.locator("[data-statement-trip-row]")).toHaveCount(1);
    await expect(page.getByText("RCP-202611-0011").first()).toBeVisible();
    await expect(page.getByText("MSR-20261125-0011").first()).toBeVisible();
    await expect(page.locator("[data-statement-total]")).toContainText(/140/);
    await expect(page.locator("[data-statement-cancelled-note]")).toHaveCount(
      0,
    );
    await expectNoHorizontalOverflow(page);
    await expectCleanExpensesUrl(page, locale, "/STM-2026-11");
  });

  test(`keeps the expenses list and statement detail within 375px in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.expenses;
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: "reduce" });

    await page.goto(`/${locale}/dashboard/expenses`);
    await expect(
      page.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();
    await expect(page.locator("[data-expense-hero]")).toBeVisible();
    await expect(page.locator("[data-statement-card]").first()).toBeVisible();
    await expect(page.locator("[data-statement-row]").first()).toBeHidden();
    await expectNoHorizontalOverflow(page);

    await page.goto(`/${locale}/dashboard/expenses/STM-2026-12`);
    await expect(
      page.getByRole("heading", { level: 1, name: labels.detail.title }),
    ).toBeVisible();
    await expect(
      page.locator("[data-statement-trip-card]").first(),
    ).toBeVisible();
    await expect(page.locator("[data-statement-table]")).toBeHidden();
    await expect(page.locator("[data-statement-total]")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectCleanExpensesUrl(page, locale, "/STM-2026-12");
  });

  test(`returns workspace 404 for malformed statement IDs and unavailable state for missing valid periods in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.expenses;
    await setupCorporateSession(page, E2E_ADMIN_USER);

    const malformedResponse = await page.goto(
      `/${locale}/dashboard/expenses/STM-9999-99`,
    );
    expect(malformedResponse?.status()).toBe(404);
    await expect(page.locator("[data-expense-not-found]")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: labels.notFound.title }),
    ).toBeVisible();
    await expect(
      page.locator("[data-workspace-nav-item='overview'] a"),
    ).toBeVisible();

    await page.getByRole("link", { name: labels.notFound.back }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard/expenses$`));
    await expect(page.locator("[data-expense-hero]")).toBeVisible();

    const missingPeriodResponse = await page.goto(
      `/${locale}/dashboard/expenses/STM-2025-01`,
    );
    expect(missingPeriodResponse?.status()).toBe(200);
    await expect(page.locator("[data-statement-empty]")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: labels.detail.emptyTitle }),
    ).toBeVisible();
    await expectCleanExpensesUrl(page, locale, "/STM-2025-01");
  });

  test(`restricts expenses list and detail for employees with zero statement API fetches in ${locale}`, async ({
    page,
  }) => {
    const { corporateMock } = await setupCorporateSession(
      page,
      E2E_EMPLOYEE_USER,
    );
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.emulateMedia({ reducedMotion: "reduce" });

    await page.goto(`/${locale}/dashboard/expenses`);
    await expect(page.locator("[data-expenses-restricted]")).toBeVisible();
    await expect(page.locator("[data-expense-hero]")).toHaveCount(0);
    await expect(page.locator("[data-expense-paid-spend]")).toHaveCount(0);
    await expect(page.locator("[data-statement-row]")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("123-456-789");
    await expect(page.locator("main")).not.toContainText("RCP-");
    await expect(page.locator("main")).not.toContainText("Nadia Rashed");
    await expectNoHorizontalOverflow(page);
    await expectCleanExpensesUrl(page, locale);

    await page.goto(`/${locale}/dashboard/expenses/STM-2026-12`);
    await expect(page.locator("[data-expenses-restricted]")).toBeVisible();
    await expect(page.locator("[data-statement-total]")).toHaveCount(0);
    await expect(page.locator("[data-statement-trip-row]")).toHaveCount(0);
    await expect(page.locator("[data-organization-tax-id]")).toHaveCount(0);
    await expect(page.locator("[data-statement-print]")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("123-456-789");
    await expect(page.locator("main")).not.toContainText("RCP-");
    await expect(page.locator("main")).not.toContainText("Nadia Rashed");
    await expectNoHorizontalOverflow(page);
    await expectCleanExpensesUrl(page, locale, "/STM-2026-12");

    const statementRequests = corporateMock
      .getRecordedRequests()
      .filter((req) => req.path.includes("/statements"));
    expect(statementRequests).toHaveLength(0);
  });

  test(`prints a clean statement letterhead and semantic table in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.expenses;
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/${locale}/dashboard/expenses/STM-2026-12`);
    await expect(page.locator("[data-statement-total]")).toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(page.locator("aside")).toBeHidden();
    await expect(page.locator("header")).toBeHidden();
    await expect(page.locator("[data-expense-letterhead]")).toBeVisible();
    await expect(page.locator("[data-expense-letterhead]")).toContainText(
      labels.detail.letterhead.notice,
    );
    await expect(page.locator("[data-statement-table]")).toBeVisible();
    await expect(
      page.locator("[data-statement-trip-row]").first(),
    ).toBeVisible();
    await expect(
      page.locator("[data-statement-trip-card]").first(),
    ).toBeHidden();
    await expect(page.locator("[data-statement-print]")).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: labels.detail.title }),
    ).toBeHidden();

    const printStyles = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      return {
        backgroundColor: body.backgroundColor,
        color: body.color,
      };
    });
    expect(printStyles.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(printStyles.color).toBe("rgb(0, 0, 0)");
  });
}
