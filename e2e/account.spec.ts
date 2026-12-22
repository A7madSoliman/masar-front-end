import { expect, test, type Locator, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

const PRIMARY_NAV = {
  ar: "التنقل الرئيسي",
  en: "Primary navigation",
  fr: "Navigation principale",
} as const;

async function expectCleanAccountUrl(page: Page, locale: string, path: string) {
  const url = new URL(page.url());
  expect(url.pathname).toBe(`/${locale}${path}`);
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

async function expectSelectLabelsToFit(select: Locator, label: string) {
  const values = await select
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    );
  expect(values.length).toBeGreaterThan(0);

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
      `${label} option "${fit.text}" overflows its label area`,
    ).toBeLessThanOrEqual(fit.contentWidth + 0.5);
    expect(
      fit.paddingInlineEnd,
      `${label} option "${fit.text}" lacks trailing chevron clearance`,
    ).toBeGreaterThanOrEqual(40);
    expect(fit.left).toBeGreaterThanOrEqual(0);
    expect(fit.right).toBeLessThanOrEqual(fit.viewportWidth);
  }

  await select.selectOption(values[0]!);
}

function bookingSurface(page: Page, width: number, id: string): Locator {
  return width >= 768
    ? page.locator(`[data-booking-row="${id}"]`)
    : page.locator(`[data-booking-card="${id}"]`);
}

for (const locale of LOCALES) {
  test(`renders personal account routes without marketing chrome or corporate controls in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.emulateMedia({ reducedMotion: "reduce" });

    await page.goto(`/${locale}/account`);

    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await expect(page.locator("main#main-content")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: PRIMARY_NAV[locale] }),
    ).toHaveCount(0);
    await expect(page.locator("[data-account-shell]")).toBeVisible();
    await expect(page.locator("[data-workspace-nav-item]")).toHaveCount(0);
    await expect(page.locator("[data-role-option]")).toHaveCount(0);
    await expect(
      page.getByText(
        /Nukhba|Corporate admin|Corporate employee|Simulation role/,
      ),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: labels.overview.title }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: labels.shell.navLabel }),
    ).toBeVisible();
    await expect(page.locator("[data-account-nav-item]")).toHaveCount(3);

    const overviewLink = page.locator("[data-account-nav-item='overview'] a");
    await expect(overviewLink).toHaveAttribute("href", `/${locale}/account`);
    await expect(overviewLink).toHaveAttribute("aria-current", "page");
    const bookingsLink = page.locator("[data-account-nav-item='bookings'] a");
    await expect(bookingsLink).toHaveAttribute(
      "href",
      `/${locale}/account/bookings`,
    );
    await expect(bookingsLink).not.toHaveAttribute("aria-current", "page");
    const profile = page.locator("[data-account-nav-item='profile'] a");
    await expect(profile).toBeVisible();
    await expect(profile).toHaveAttribute("href", `/${locale}/account/profile`);
    await expect(profile).toContainText(labels.shell.profile);
    await expect(profile).not.toHaveAttribute("aria-current", "page");
    await expect(
      page.locator("[data-account-nav-item='profile'] [aria-disabled='true']"),
    ).toHaveCount(0);
    await expect(
      page.getByText(labels.shell.greeting.replace("{name}", "Tarek El-Masry")),
    ).toBeVisible();
    await expect(page.getByText(labels.shell.overviewSubtitle)).toBeVisible();
    await expect(page.locator("[data-account-kpi-value='total']")).toHaveText(
      "6",
    );
    await expect(
      page.locator("[data-account-kpi-value='upcoming']"),
    ).toHaveText("3");
    await expect(
      page.locator("[data-account-kpi-value='completed']"),
    ).toHaveText("2");
    await expect(page.locator("[data-upcoming-trip-reference]")).toHaveText(
      "MSR-20261228-1001",
    );
    await expect(page.locator("[data-recent-booking-row]")).toHaveCount(3);
    await expect(page.locator("[data-recent-booking-card]")).toHaveCount(3);
    await expectCleanAccountUrl(page, locale, "/account");

    await bookingsLink.click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/bookings$`));
    await expect(
      page.locator("[data-account-nav-item='bookings'] a"),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.locator("[data-account-nav-item='overview'] a"),
    ).not.toHaveAttribute("aria-current", "page");
    await expect(page.getByText(labels.shell.bookingsSubtitle)).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: labels.bookings.title }),
    ).toBeVisible();
    await expect(page.locator("[data-workspace-nav-item]")).toHaveCount(0);
    await expect(page.locator("[data-role-option]")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: PRIMARY_NAV[locale] }),
    ).toHaveCount(0);
    await expect(page.locator("[data-booking-count]")).toHaveText("6");
    await expect(page.locator("[data-booking-row]")).toHaveCount(6);
    await expect(page.locator("[data-booking-card]")).toHaveCount(6);
    await expectCleanAccountUrl(page, locale, "/account/bookings");
  });

  test(`filters personal bookings in memory with unclipped status labels in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account.bookings;
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/${locale}/account/bookings`);

    const count = page.locator("[data-booking-count]");
    const status = page.locator("[data-booking-status-filter]");
    await expectSelectLabelsToFit(status, labels.filters.status);

    await status.selectOption("cancelled");
    await expect(count).toHaveText("1");
    await expect(
      page.locator("[data-booking-row='pbooking_0006']"),
    ).toContainText("MSR-20261205-1006");
    await page.getByRole("button", { name: labels.filters.reset }).click();
    await expect(count).toHaveText("6");
    await expect(status).toHaveValue("all");

    const search = page.locator("[data-booking-search]");
    await search.fill("mona");
    await expect(count).toHaveText("1");
    await expect(
      page.locator("[data-booking-row='pbooking_0003']"),
    ).toContainText("MSR-20261222-1003");

    await search.fill("rcp-202701-1002");
    await expect(count).toHaveText("1");
    await expect(
      page.locator("[data-booking-row='pbooking_0002']"),
    ).toContainText("MSR-20270103-1002");

    await search.fill("smart village");
    await expect(count).toHaveText("1");
    await expect(
      page.locator("[data-booking-row='pbooking_0006']"),
    ).toContainText("MSR-20261205-1006");

    await search.fill("airport");
    await expect(count).toHaveText("2");

    await search.fill("no-such-booking");
    await expect(count).toHaveText("0");
    await expect(page.locator("[data-booking-row]")).toHaveCount(0);
    await expect(page.getByText(labels.noMatchesTitle)).toBeVisible();
    await expect(page.getByText(labels.noMatchesDescription)).toBeVisible();

    await page.getByRole("button", { name: labels.filters.reset }).click();
    await expect(count).toHaveText("6");
    await expect(search).toHaveValue("");
    await expect(status).toHaveValue("all");
    await expect(page.locator("[data-booking-row]")).toHaveCount(6);
    await expectCleanAccountUrl(page, locale, "/account/bookings");
  });

  test(`keeps mobile account navigation and booking receipts usable without overflow in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${locale}/account`);
    await expectNoHorizontalOverflow(page);

    const trigger = page.locator("[data-account-menu-trigger]");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();

    const drawer = page.locator("dialog[open]");
    await expect(drawer).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(
      await page.evaluate(() => {
        const openDialog = document.querySelector("dialog[open]");
        return Boolean(
          openDialog && openDialog.contains(document.activeElement),
        );
      }),
    ).toBe(true);
    await expect(drawer.locator("[data-account-nav-item]")).toHaveCount(3);
    await expect(drawer).not.toContainText(/Nukhba|Corporate admin/);

    const drawerPanel = await page
      .locator("dialog[open] > div")
      .first()
      .boundingBox();
    expect(drawerPanel).not.toBeNull();
    if (locale === "ar") {
      expect(drawerPanel!.x + drawerPanel!.width).toBeGreaterThan(370);
    } else {
      expect(drawerPanel!.x).toBeLessThan(5);
    }

    await drawer.locator("[data-account-nav-item='bookings'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/bookings$`));
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: labels.bookings.title }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expect(page.locator("[data-booking-row]").first()).toBeHidden();
    await expect(page.locator("[data-booking-card]").first()).toBeVisible();

    const card = bookingSurface(page, 375, "pbooking_0003");
    const cardTrigger = card.locator("[data-booking-details-trigger]");
    await cardTrigger.click();
    const receipt = page.locator("[data-booking-dialog]");
    await expect(receipt).toBeVisible();
    await expect(receipt).toContainText("MSR-20261222-1003");
    await expect(receipt).toContainText("RCP-202612-1003");
    const dialogPanel = await page
      .locator("[data-booking-dialog] > div")
      .first()
      .boundingBox();
    expect(dialogPanel).not.toBeNull();
    expect(dialogPanel!.x).toBeGreaterThanOrEqual(0);
    expect(dialogPanel!.width).toBeLessThanOrEqual(375);
    await expectNoHorizontalOverflow(page);

    await page.keyboard.press("Escape");
    await expect(receipt).toBeHidden();
    await expect(cardTrigger).toBeFocused();
    await expectCleanAccountUrl(page, locale, "/account/bookings");
  });
}

test("clears a staged corporate handoff before opening a personal booking", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/dashboard");
  await page.locator("[data-create-trip]").click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  const corporateContext = page.locator("[data-corporate-context]");
  await expect(corporateContext).toBeVisible();
  await expect(corporateContext).toContainText("Nukhba Executive Group");

  await page.goto("/en/account");
  await expect(page.locator("[data-corporate-context]")).toHaveCount(0);
  await expect(
    page.getByText(/Nukhba|Corporate admin|Simulation role/),
  ).toHaveCount(0);

  const quickLink = page.locator("[data-account-book-trip]");
  await expect(quickLink).toHaveAttribute("href", "/en/booking");
  await quickLink.click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(page.locator("[data-corporate-context]")).toHaveCount(0);
  await expectCleanAccountUrl(page, "en", "/booking");

  await page.goto("/en/account");
  await page.locator("[data-book-new-trip]").click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(page.locator("[data-corporate-context]")).toHaveCount(0);
  await expectCleanAccountUrl(page, "en", "/booking");

  await page.goto("/en/account");
  await page.locator("[data-account-sign-out]").click();
  await expect(page).toHaveURL(/\/en\/login$/);
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expectCleanAccountUrl(page, "en", "/login");
});

test("opens the receipt dialog, prints the formal receipt sheet and restores focus on Escape", async ({
  page,
}) => {
  const accountLabels = en.account;
  const labels = accountLabels.bookings;
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account/bookings");
  await page.evaluate(() => {
    (window as unknown as { __printCalls: number }).__printCalls = 0;
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls += 1;
    };
  });

  await expect(page.locator("[data-receipt-print]")).toHaveCount(0);
  const row = page.locator("[data-booking-row='pbooking_0003']");
  const trigger = row.locator("[data-booking-details-trigger]");
  await trigger.click();

  const dialog = page.locator("[data-booking-dialog]");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("MSR-20261222-1003");
  await expect(dialog).toContainText("RCP-202612-1003");
  await expect(dialog).toContainText(accountLabels.status.inProgress);
  await expect(dialog).toContainText(accountLabels.paymentStatus.paid);
  await expect(dialog).toContainText("Mona El-Masry");
  await expect(dialog).toContainText("Tarek El-Masry");
  await expect(dialog).toContainText("tarek.elmasry@example.com");
  await expect(dialog).toContainText("Heliopolis");
  await expect(dialog).toContainText("Cairo Festival City");
  await expect(dialog).toContainText("$240");
  await expect(dialog).toContainText(accountLabels.service.hourly);
  await expect(dialog).toContainText(accountLabels.timing.scheduled);
  await expect(dialog).toContainText("Executive SUV & MPV");
  await expect(dialog).toContainText("Mercedes-Benz V-Class");
  await expect(dialog).toContainText(labels.dialog.bookedForSomeoneElse);
  await expect(dialog).toContainText(labels.dialog.policyNote);
  await expect(dialog).toContainText(labels.dialog.receiptDescription);
  await expect(dialog).toContainText(labels.dialog.printHint);
  await expect(
    dialog.getByRole("button", { name: /Cancel|Modify|Refund/i }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const openDialog = document.querySelector("dialog[open]");
      return Boolean(openDialog && openDialog.contains(document.activeElement));
    }),
  ).toBe(true);

  const panel = await page
    .locator("[data-booking-dialog] > div")
    .first()
    .boundingBox();
  expect(panel).not.toBeNull();
  expect(panel!.x).toBeGreaterThan(700);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(1366);

  const printSheet = page.locator("[data-receipt-print]");
  await expect(printSheet).toBeHidden();
  await expect(dialog.locator("[data-receipt-print-trigger]")).toBeVisible();
  await expect(dialog.locator("[data-receipt-print-trigger]")).toHaveText(
    labels.dialog.print,
  );
  await expect(printSheet).toContainText("MASAR");
  await expect(printSheet).toContainText(labels.print.title);
  await expect(printSheet).toContainText(labels.print.notice);
  await expect(printSheet).toContainText("RCP-202612-1003");
  await expect(printSheet).toContainText("MSR-20261222-1003");
  await expect(printSheet).toContainText("Tarek El-Masry");
  await expect(printSheet).toContainText("Mona El-Masry");
  await expect(printSheet).toContainText("Heliopolis");
  await expect(printSheet).toContainText("$240");

  await dialog.locator("[data-receipt-print-trigger]").click();
  expect(
    await page.evaluate(
      () => (window as unknown as { __printCalls: number }).__printCalls,
    ),
  ).toBe(1);

  await page.emulateMedia({ media: "print" });
  await expect(printSheet).toBeVisible();
  await expect(printSheet).toContainText(labels.print.footerNote);
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-account-bookings-screen]")).toBeHidden();
  await expect(page.locator("aside")).toBeHidden();
  await expect(page.locator("[data-account-menu-trigger]")).toBeHidden();

  await page.emulateMedia({ media: "screen" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-receipt-print]")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

for (const locale of LOCALES) {
  test(`navigates to Profile & security from the overview quick link and sidebar in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/${locale}/account`);
    await expectNoHorizontalOverflow(page);
    await expectCleanAccountUrl(page, locale, "/account");

    const quickLink = page.locator("[data-account-profile-link]");
    await expect(quickLink).toHaveAttribute(
      "href",
      `/${locale}/account/profile`,
    );
    await quickLink.click();

    await expect(page).toHaveURL(new RegExp(`/${locale}/account/profile$`));
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: labels.profile.title,
      }),
    ).toBeVisible();
    const profileLink = page.locator("[data-account-nav-item='profile'] a");
    await expect(profileLink).toHaveAttribute(
      "href",
      `/${locale}/account/profile`,
    );
    await expect(profileLink).toHaveAttribute("aria-current", "page");
    await expect(profileLink).toHaveAttribute("data-active", "true");
    await expect(page.getByText(labels.shell.profileSubtitle)).toBeVisible();
    await expect(page.getByText(labels.shell.overviewSubtitle)).toHaveCount(0);
    await expect(
      page.locator("[data-profile-card='information']"),
    ).toBeVisible();
    await expect(page.locator("[data-profile-card='security']")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectCleanAccountUrl(page, locale, "/account/profile");

    await page.locator("[data-account-nav-item='overview'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
    await expect(
      page.getByRole("heading", { level: 1, name: labels.overview.title }),
    ).toBeVisible();
    await expect(
      page.locator("[data-account-nav-item='profile'] a"),
    ).not.toHaveAttribute("aria-current", "page");

    await page.locator("[data-account-nav-item='profile'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/profile$`));
    await expect(
      page.locator("[data-account-nav-item='profile'] a"),
    ).toHaveAttribute("aria-current", "page");
    await expectCleanAccountUrl(page, locale, "/account/profile");
  });

  test(`edits profile details and keeps the updated greeting across account routes in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    const copy = labels.profile;
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/${locale}/account/profile`);
    await expectCleanAccountUrl(page, locale, "/account/profile");

    const fullName = page.locator("[data-profile-full-name]");
    const phone = page.locator("[data-profile-phone]");
    await expect(fullName).toHaveValue("Tarek El-Masry");
    await expect(phone).toHaveValue("+20 100 123 4567");
    await expect(page.locator("[data-profile-email]")).toHaveAttribute(
      "readonly",
      "",
    );
    await expect(page.locator("[data-profile-email]")).toHaveValue(
      "tarek.elmasry@example.com",
    );
    await expect(
      page.locator("[data-profile-single-identity-note]"),
    ).toContainText("Single Identity");
    await expect(
      page.locator("[data-profile-method='email-password']"),
    ).toContainText(copy.securityCard.methods.emailPassword);
    await expect(page.locator("[data-profile-method='google']")).toContainText(
      copy.securityCard.methods.googleStatus,
    );

    await fullName.fill("");
    await phone.fill("abc");
    await page.getByRole("button", { name: copy.profileCard.save }).click();
    await expect(
      page.getByText(copy.profileCard.errors.fullNameRequired),
    ).toBeVisible();
    await expect(
      page.getByText(copy.profileCard.errors.phoneInvalid),
    ).toBeVisible();
    await expect(fullName).toBeFocused();
    await expect(page.locator("[data-profile-save-status]")).toHaveCount(0);

    await fullName.fill("Nour Hassan");
    await phone.fill("1001234567");
    await page.getByRole("button", { name: copy.profileCard.save }).click();
    const saved = page.locator("[data-profile-save-status]");
    await expect(saved).toBeVisible();
    await expect(saved).toContainText(copy.profileCard.saved);
    const updatedGreeting = labels.shell.greeting.replace(
      "{name}",
      "Nour Hassan",
    );
    const defaultGreeting = labels.shell.greeting.replace(
      "{name}",
      "Tarek El-Masry",
    );
    await expect(page.locator("[data-account-greeting]")).toHaveText(
      updatedGreeting,
    );
    await expectNoHorizontalOverflow(page);
    await expectCleanAccountUrl(page, locale, "/account/profile");

    await page.locator("[data-account-nav-item='bookings'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/bookings$`));
    await expect(page.locator("[data-account-greeting]")).toHaveText(
      updatedGreeting,
    );
    await expectCleanAccountUrl(page, locale, "/account/bookings");

    await page.locator("[data-account-nav-item='overview'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
    await expect(page.locator("[data-account-greeting]")).toHaveText(
      updatedGreeting,
    );
    await expect(page.locator("[data-account-identity-note]")).toContainText(
      "Nour Hassan",
    );
    await expect(page.locator("[data-account-identity-note]")).toContainText(
      "tarek.elmasry@example.com",
    );
    await expectCleanAccountUrl(page, locale, "/account");

    await page.reload();
    await expect(page.locator("[data-account-greeting]")).toHaveText(
      defaultGreeting,
    );
    await page.locator("[data-account-nav-item='profile'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/profile$`));
    await expect(page.locator("[data-profile-full-name]")).toHaveValue(
      "Tarek El-Masry",
    );
    await expect(page.locator("[data-profile-phone]")).toHaveValue(
      "+20 100 123 4567",
    );
    await expectCleanAccountUrl(page, locale, "/account/profile");
  });

  test(`validates and clears the simulated password change and signs out from the profile in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    const copy = labels.profile;
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/${locale}/account/profile`);

    const current = page.locator("[data-profile-current-password]");
    const next = page.locator("[data-profile-new-password]");
    const confirm = page.locator("[data-profile-confirm-password]");
    const submit = page.getByRole("button", { name: copy.password.submit });
    await expect(current).toHaveAttribute("type", "password");

    await submit.click();
    await expect(
      page.getByText(copy.password.errors.currentRequired),
    ).toBeVisible();
    await expect(
      page.getByText(copy.password.errors.newRequired),
    ).toBeVisible();
    await expect(current).toBeFocused();

    await current.fill("current-demo-only");
    await next.fill("short");
    await confirm.fill("short");
    await submit.click();
    await expect(
      page.getByText(copy.password.errors.newTooShort),
    ).toBeVisible();
    await expect(next).toBeFocused();

    await next.fill("current-demo-only");
    await confirm.fill("current-demo-only");
    await submit.click();
    await expect(
      page.getByText(copy.password.errors.newSameAsCurrent),
    ).toBeVisible();
    await expect(next).toBeFocused();

    await next.fill("new-demo-only");
    await confirm.fill("different-demo-only");
    await submit.click();
    await expect(
      page.getByText(copy.password.errors.confirmMismatch),
    ).toBeVisible();
    await expect(confirm).toBeFocused();
    await expect(page.locator("[data-profile-password-status]")).toHaveCount(0);

    await confirm.fill("new-demo-only");
    await submit.click();
    await expect(current).toHaveValue("");
    await expect(next).toHaveValue("");
    await expect(confirm).toHaveValue("");
    const status = page.locator("[data-profile-password-status]");
    await expect(status).toBeVisible();
    await expect(status).toContainText(copy.password.saved);
    await expect(
      page.getByRole("link", { name: copy.actions.resetPassword }),
    ).toHaveAttribute("href", `/${locale}/forgot-password`);
    await expect(page.locator("[data-profile-method='google']")).toContainText(
      copy.securityCard.methods.googleStatus,
    );
    await expectNoHorizontalOverflow(page);
    await expectCleanAccountUrl(page, locale, "/account/profile");

    await page.locator("[data-profile-sign-out]").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/login$`));
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expectCleanAccountUrl(page, locale, "/login");
  });

  test(`keeps profile and security usable without horizontal overflow on mobile in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    const copy = labels.profile;
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${locale}/account`);
    await expectNoHorizontalOverflow(page);

    const trigger = page.locator("[data-account-menu-trigger]");
    await trigger.click();
    const drawer = page.locator("dialog[open]");
    await expect(drawer).toBeVisible();
    await drawer.locator("[data-account-nav-item='profile'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/profile$`));
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.locator("[data-profile-full-name]").fill("Nour Hassan");
    await page.locator("[data-profile-phone]").fill("1001234567");
    await page.getByRole("button", { name: copy.profileCard.save }).click();
    await expect(page.locator("[data-profile-save-status]")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page
      .locator("[data-profile-current-password]")
      .fill("current-demo-only");
    await page.locator("[data-profile-new-password]").fill("new-demo-only");
    await page.locator("[data-profile-confirm-password]").fill("new-demo-only");
    await page.getByRole("button", { name: copy.password.submit }).click();
    await expect(page.locator("[data-profile-password-status]")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    for (const selector of [
      "[data-profile-save]",
      "[data-profile-password-submit]",
      "[data-profile-reset-link]",
      "[data-profile-sign-out]",
    ]) {
      const box = await page.locator(selector).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    }
    await expectCleanAccountUrl(page, locale, "/account/profile");
  });
}
