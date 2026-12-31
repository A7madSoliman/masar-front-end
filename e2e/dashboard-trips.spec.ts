import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  E2E_ADMIN_USER,
  E2E_EMPLOYEE_USER,
  E2E_MULTI_ORG_USER,
  E2E_ORG_SECONDARY_ID,
  setupCorporateSession,
} from "./helpers/corporate-mock";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

async function expectCleanTripsUrl(page: Page, locale: string) {
  const url = new URL(page.url());
  expect(url.pathname).toBe(`/${locale}/dashboard/trips`);
  expect(url.search).toBe("");
  expect(url.hash).toBe("");
  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });
}

async function expectFilterSelectLabelsToFit(page: Page) {
  for (const attr of ["data-trip-month", "data-trip-status-filter"] as const) {
    const select = page.locator(`[${attr}]`);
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
        `${attr} option "${fit.text}" overflows its label area`,
      ).toBeLessThanOrEqual(fit.contentWidth + 0.5);
      expect(
        fit.paddingInlineEnd,
        `${attr} option "${fit.text}" lacks trailing chevron clearance`,
      ).toBeGreaterThanOrEqual(40);
      expect(fit.left).toBeGreaterThanOrEqual(0);
      expect(fit.right).toBeLessThanOrEqual(fit.viewportWidth);
    }

    await select.selectOption("all");
  }
}

test.describe("corporate trips and trip detail", () => {
  test("scopes employee Overview and Trips views consistently across navigation", async ({
    page,
  }) => {
    await setupCorporateSession(page, E2E_EMPLOYEE_USER);
    await page.goto("/en/dashboard");
    const aside = page.locator("aside");

    await expect(page.locator("[data-kpi-card]")).toHaveCount(3);
    await expect(page.locator("[data-trip-row]")).toHaveCount(3);

    await aside.locator("[data-workspace-nav-item='trips'] a").click();
    await expect(page).toHaveURL(/\/en\/dashboard\/trips$/);
    await expect(
      page.getByText(en.dashboard.shell.tripsSubtitle),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: en.dashboard.trips.employeeTitle,
      }),
    ).toBeVisible();
    await expect(page.locator("[data-trip-month]")).toHaveValue("all");
    await expect(page.locator("[data-trip-count]")).toHaveText("4");
    await expect(page.locator("[data-trip-row]")).toHaveCount(4);
    await expect(
      aside.locator("[data-workspace-nav-item='trips'] a"),
    ).toHaveAttribute("aria-current", "page");

    await aside.locator("[data-workspace-nav-item='overview'] a").click();
    await expect(page).toHaveURL(/\/en\/dashboard$/);
    await expect(page.getByText(/Monthly overview/)).toBeVisible();

    await page
      .getByRole("link", { name: en.dashboard.overview.viewAllTrips })
      .click();
    await expect(page).toHaveURL(/\/en\/dashboard\/trips$/);
    await expect(page.locator("[data-trip-count]")).toHaveText("4");
    await expect(page.locator("[data-trip-row]")).toHaveCount(4);
    await expectCleanTripsUrl(page, "en");
  });

  test("paginates and filters by month, status, and server search without touching URL or storage", async ({
    page,
  }) => {
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.goto("/en/dashboard/trips");
    const count = page.locator("[data-trip-count]");
    const month = page.locator("[data-trip-month]");
    const status = page.locator("[data-trip-status-filter]");
    const search = page.locator("[data-trip-search]");

    await expect(month).toHaveValue("all");
    await expect(count).toHaveText("11");
    await expect(page.locator("[data-trip-row]")).toHaveCount(10);
    await expect(
      page.locator("[data-workspace-pagination='trips']"),
    ).toBeVisible();

    await page.locator("[data-pagination-next='trips']").click();
    await expect(page.locator("[data-trip-row]")).toHaveCount(1);
    await expect(page.locator("[data-trip-row]").first()).toContainText(
      "MSR-20261125-0011",
    );
    await page.locator("[data-pagination-prev='trips']").click();
    await expect(page.locator("[data-trip-row]")).toHaveCount(10);

    await month.selectOption("2026-11");
    await expect(count).toHaveText("1");
    await expect(page.locator("[data-trip-row]")).toHaveCount(1);
    await expect(page.locator("[data-trip-row]")).toContainText(
      "MSR-20261125-0011",
    );

    await month.selectOption("2026-12");
    await expect(count).toHaveText("10");

    await status.selectOption("cancelled");
    await expect(count).toHaveText("1");
    await expect(page.locator("[data-trip-row]")).toContainText(
      "MSR-20261208-0003",
    );

    await status.selectOption("all");
    await search.fill("north coast");
    await expect(count).toHaveText("1");
    await expect(page.locator("[data-trip-row]")).toContainText(
      "MSR-20261222-0010",
    );

    await search.fill("nadia");
    await expect(count).toHaveText("2");

    await search.fill("no-such-trip");
    await expect(count).toHaveText("0");
    await expect(
      page.getByText(en.dashboard.trips.noMatchesTitle),
    ).toBeVisible();
    await page.locator("[data-trip-reset]").click();
    await expect(count).toHaveText("11");
    await expect(search).toHaveValue("");
    await expect(month).toHaveValue("all");
    await expectCleanTripsUrl(page, "en");
  });

  test("loads live trip detail, restores focus on Escape, and remounts cleanly on org switch", async ({
    page,
  }) => {
    await setupCorporateSession(page, E2E_MULTI_ORG_USER);
    await page.goto("/en/dashboard/trips");
    await expect(page.locator("[data-trip-count]")).toHaveText("11");

    const row = page
      .locator("[data-trip-row]")
      .filter({ hasText: "MSR-20261218-0007" });
    const trigger = row.locator("[data-trip-details-trigger]");
    await trigger.click();

    const dialog = page.getByRole("dialog", {
      name: en.dashboard.trips.detail.title,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("MSR-20261218-0007");
    await expect(dialog).toContainText(en.dashboard.trips.status.booked);
    await expect(dialog).toContainText(en.dashboard.trips.paymentStatus.paid);
    await expect(dialog).toContainText("RCP-202612-0007");
    await expect(dialog).toContainText("Jean-Marc Dubois");
    await expect(dialog).toContainText("Omar Farouk");
    await expect(dialog).toContainText(
      en.dashboard.trips.detail.bookedForSomeoneElse,
    );
    await expect(dialog).toContainText("Executive Sedan");
    await expect(dialog).toContainText("Mercedes-Benz E-Class");
    await expect(dialog).toContainText("$150");
    await expect(
      dialog.getByRole("button", { name: /Cancel|Modify|Refund/i }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        Boolean(
          document
            .querySelector("dialog[open]")
            ?.contains(document.activeElement),
        ),
      ),
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    // Switch to secondary organization (employee role, 1 hourly trip with null dropoff).
    await page
      .locator("aside [data-org-switcher]")
      .selectOption(E2E_ORG_SECONDARY_ID);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: en.dashboard.trips.employeeTitle,
      }),
    ).toBeVisible();
    await expect(page.locator("[data-trip-count]")).toHaveText("1");
    await page
      .locator("[data-trip-row]")
      .first()
      .locator("[data-trip-details-trigger]")
      .click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("MSR-20261219-0101");
    await expect(dialog).toContainText("Garden City");
    await expect(dialog).toContainText("$190");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expectCleanTripsUrl(page, "en");
  });

  for (const locale of LOCALES) {
    test(`keeps every month and status filter label unclipped in ${locale}`, async ({
      page,
    }) => {
      await setupCorporateSession(page, E2E_ADMIN_USER);
      await page.emulateMedia({ reducedMotion: "reduce" });

      for (const viewport of [
        { width: 1366, height: 768 },
        { width: 375, height: 812 },
      ]) {
        await page.setViewportSize(viewport);
        await page.goto(`/${locale}/dashboard/trips`);
        await expect(page.locator("[data-trip-count]")).toHaveText("11");

        await expectFilterSelectLabelsToFit(page);
        const widths = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(widths.scrollWidth).toBeLessThanOrEqual(widths.clientWidth);
        await expectCleanTripsUrl(page, locale);
      }
    });
  }

  for (const locale of LOCALES) {
    test(`keeps the trips card and full-width detail sheet within 375px in ${locale}`, async ({
      page,
    }) => {
      const labels = MESSAGES[locale].dashboard.trips;
      await setupCorporateSession(page, E2E_ADMIN_USER);
      await page.setViewportSize({ width: 375, height: 812 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/${locale}/dashboard/trips`);

      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await expect(
        page.getByRole("heading", { level: 1, name: labels.title }),
      ).toBeVisible();
      await expect(page.locator("[data-trip-row]").first()).toBeHidden();
      await expect(page.locator("[data-trip-card]").first()).toBeVisible();

      const listWidths = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(listWidths.scrollWidth).toBeLessThanOrEqual(
        listWidths.clientWidth,
      );

      await page
        .locator("[data-trip-card]")
        .first()
        .locator("[data-trip-details-trigger]")
        .click();

      const dialog = page.getByRole("dialog", { name: labels.detail.title });
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText("MSR-20261222-0010");
      const panelBox = await page
        .locator("dialog[open] > div")
        .first()
        .boundingBox();
      expect(panelBox).not.toBeNull();
      expect(panelBox!.x).toBeLessThanOrEqual(1);
      expect(panelBox!.width).toBeGreaterThanOrEqual(373);

      const openWidths = await page.evaluate(() => {
        const dialogElement =
          document.querySelector<HTMLDialogElement>("dialog[open]");
        const panel = dialogElement?.querySelector<HTMLElement>(":scope > div");
        return {
          docScroll: document.documentElement.scrollWidth,
          docClient: document.documentElement.clientWidth,
          dialogScroll: dialogElement?.scrollWidth ?? 0,
          dialogClient: dialogElement?.clientWidth ?? 0,
          panelScroll: panel?.scrollWidth ?? 0,
          panelClient: panel?.clientWidth ?? 0,
        };
      });
      expect(openWidths.docScroll).toBeLessThanOrEqual(openWidths.docClient);
      expect(openWidths.dialogScroll).toBeLessThanOrEqual(
        openWidths.dialogClient,
      );
      expect(openWidths.panelScroll).toBeLessThanOrEqual(
        openWidths.panelClient,
      );
      expect(
        await page.evaluate(() =>
          Boolean(
            document
              .querySelector("dialog[open]")
              ?.contains(document.activeElement),
          ),
        ),
      ).toBe(true);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expectCleanTripsUrl(page, locale);
    });
  }

  test("keeps corporate trips read-only and shows clean empty state for symbols-only search", async ({
    page,
  }) => {
    await setupCorporateSession(page, E2E_ADMIN_USER);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/en/dashboard/trips");
    const firstRow = page.locator("[data-trip-row]").first();
    await expect(firstRow).toBeVisible();

    // Corporate trip detail remains strictly read-only with no cancel control
    await firstRow.locator("[data-trip-details-trigger]").click();
    const dialog = page.locator("[data-trip-dialog]");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("[data-booking-cancel-trigger]")).toHaveCount(
      0,
    );
    await expect(dialog.getByRole("button", { name: /cancel/i })).toHaveCount(
      0,
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    const search = page.locator("[data-trip-search]");
    for (const term of ["-", "!!!"]) {
      await search.fill(term);
      await expect(
        page.getByText(en.dashboard.trips.noMatchesTitle),
      ).toBeVisible();
      await expect(
        page.locator("[data-workspace-pagination='trips']"),
      ).toHaveCount(0);
      await expect(page.locator("main")).not.toContainText("Page 1 of 0");
    }
  });
});
