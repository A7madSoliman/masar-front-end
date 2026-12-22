import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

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
  }
}

test.describe("corporate trips and trip detail", () => {
  test("preserves the simulated employee role between Overview and Trips", async ({
    page,
  }) => {
    await page.goto("/en/dashboard");
    const aside = page.locator("aside");

    await aside.locator("[data-role-option='employee']").click();
    await expect(
      aside.locator("[data-role-option='employee']"),
    ).toHaveAttribute("aria-pressed", "true");

    await aside.locator("[data-workspace-nav-item='trips'] a").click();
    await expect(page).toHaveURL(/\/en\/dashboard\/trips$/);
    await expect(
      page.getByText(en.dashboard.shell.tripsSubtitle),
    ).toBeVisible();
    await expect(
      aside.locator("[data-role-option='employee']"),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: en.dashboard.trips.employeeTitle,
      }),
    ).toBeVisible();
    await expect(page.locator("[data-trip-count]")).toHaveText("3");
    await expect(page.locator("[data-trip-row]")).toHaveCount(3);
    await expect(
      aside.locator("[data-workspace-nav-item='trips'] a"),
    ).toHaveAttribute("aria-current", "page");

    await aside.locator("[data-workspace-nav-item='overview'] a").click();
    await expect(page).toHaveURL(/\/en\/dashboard$/);
    await expect(page.getByText(/Monthly overview/)).toBeVisible();
    await expect(
      aside.locator("[data-role-option='employee']"),
    ).toHaveAttribute("aria-pressed", "true");

    await page
      .getByRole("link", { name: en.dashboard.overview.viewAllTrips })
      .click();
    await expect(page).toHaveURL(/\/en\/dashboard\/trips$/);
    await expect(
      aside.locator("[data-role-option='employee']"),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-trip-count]")).toHaveText("3");
    await expect(page.locator("[data-trip-row]")).toHaveCount(3);
    await expectCleanTripsUrl(page, "en");
  });

  test("filters by month, status and in-memory search without touching the URL or storage", async ({
    page,
  }) => {
    await page.goto("/en/dashboard/trips");
    const count = page.locator("[data-trip-count]");
    await expect(count).toHaveText("10");

    const month = page.locator("[data-trip-month]");
    await month.selectOption("2026-11");
    await expect(count).toHaveText("1");
    await expect(page.locator("[data-trip-row]")).toHaveCount(1);
    await expect(page.locator("[data-trip-row]")).toContainText(
      "MSR-20261125-0011",
    );

    await month.selectOption("all");
    await expect(count).toHaveText("11");

    await month.selectOption("2026-12");
    const status = page.locator("[data-trip-status-filter]");
    await status.selectOption("cancelled");
    await expect(count).toHaveText("1");
    await expect(page.locator("[data-trip-row]")).toContainText(
      "MSR-20261208-0003",
    );

    await status.selectOption("all");
    const search = page.locator("[data-trip-search]");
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
    await page
      .getByRole("button", { name: en.dashboard.trips.filters.reset })
      .click();
    await expect(count).toHaveText("10");
    await expect(search).toHaveValue("");
    await expect(month).toHaveValue("2026-12");
    await expectCleanTripsUrl(page, "en");
  });

  test("opens an accessible detail sheet, restores focus on Escape and closes when role access is revoked", async ({
    page,
  }) => {
    await page.goto("/en/dashboard/trips");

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

    const otherRow = page
      .locator("[data-trip-row]")
      .filter({ hasText: "MSR-20261222-0010" });
    await otherRow.locator("[data-trip-details-trigger]").click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Karim Haddad");

    // The modal makes outside controls inert, so simulate an external role
    // change directly in the page to prove unauthorized detail auto-closes.
    await page
      .locator("aside [data-role-option='employee']")
      .evaluate((element) => {
        element.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
      });
    await expect(dialog).toBeHidden();
    await expect(page.locator("[data-trip-count]")).toHaveText("3");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: en.dashboard.trips.employeeTitle,
      }),
    ).toBeVisible();

    await page
      .locator("aside [data-role-option='admin']")
      .evaluate((element) => {
        element.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
      });
    await expect(page.locator("[data-trip-count]")).toHaveText("10");
    await expect(dialog).toBeHidden();
    await expectCleanTripsUrl(page, "en");
  });

  for (const locale of LOCALES) {
    test(`keeps every month and status filter label unclipped in ${locale}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });

      for (const viewport of [
        { width: 1366, height: 768 },
        { width: 375, height: 812 },
      ]) {
        await page.setViewportSize(viewport);
        await page.goto(`/${locale}/dashboard/trips`);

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
});
