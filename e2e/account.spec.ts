import { expect, test, type Locator, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  E2E_DEFAULT_PROFILE,
  installAccountApiMock,
} from "./helpers/account-mock";
import {
  installAuthApiMock,
  MOCK_CORPORATE_USER,
  MOCK_PERSONAL_USER,
} from "./helpers/auth-mock";
import {
  E2E_ADMIN_USER,
  setupCorporateSession,
} from "./helpers/corporate-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

const PRIMARY_NAV = {
  ar: "التنقل الرئيسي",
  en: "Primary navigation",
  fr: "Navigation principale",
} as const;

async function setupAuthenticatedAccount(page: Page) {
  const authMock = await installAuthApiMock(page, {
    initialUser: {
      ...MOCK_PERSONAL_USER,
      phone: E2E_DEFAULT_PROFILE.phone,
    },
  });
  const accountMock = await installAccountApiMock(page, {
    syncAuthUser: (user) => authMock.setCurrentUser(user),
  });
  return { authMock, accountMock };
}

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
  test(`redirects unauthenticated visitors from /account to /login in ${locale}`, async ({
    page,
  }) => {
    await installAuthApiMock(page, { initialUser: null });
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto(`/${locale}/account`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/login$`));
    await expect(page.locator("[data-account-overview]")).toHaveCount(0);
    await expect(page.getByText(/Tarek El-Masry/)).toHaveCount(0);
  });

  test(`renders live personal account routes without marketing chrome or corporate controls in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    await setupAuthenticatedAccount(page);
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
    await expect(page.locator("[data-account-corporate-link]")).toHaveCount(0);
    await expect(page.locator("[data-workspace-nav-item]")).toHaveCount(0);
    await expect(page.locator("[data-role-option]")).toHaveCount(0);
    await expect(page.locator("[data-account-preview-note]")).toHaveCount(0);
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

    await expect(
      page.getByText(
        labels.shell.greeting.replace("{name}", E2E_DEFAULT_PROFILE.fullName),
      ),
    ).toBeVisible();
    await expect(page.locator("[data-account-kpi-value='total']")).toHaveText(
      "12",
    );
    await expect(
      page.locator("[data-account-kpi-value='upcoming']"),
    ).toHaveText("3");
    await expect(
      page.locator("[data-account-kpi-value='completed']"),
    ).toHaveText("8");
    await expect(page.locator("[data-upcoming-trip-reference]")).toHaveText(
      "MSR-20261228-1001",
    );
    await expect(page.locator("[data-recent-booking-row]")).toHaveCount(3);
    await expectCleanAccountUrl(page, locale, "/account");

    await page.locator("[data-account-nav-item='bookings'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account/bookings$`));
    await expect(page.locator("[data-booking-count]")).toHaveText("12");
    await expect(page.locator("[data-booking-row]")).toHaveCount(10);
    await expect(page.locator("[data-booking-pagination]")).toBeVisible();
    await expectCleanAccountUrl(page, locale, "/account/bookings");
  });

  test(`filters, searches, sorts, and paginates bookings via server API in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account.bookings;
    await setupAuthenticatedAccount(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/${locale}/account/bookings`);

    const count = page.locator("[data-booking-count]");
    const status = page.locator("[data-booking-status-filter]");
    await expect(count).toHaveText("12");
    await expectSelectLabelsToFit(status, labels.filters.status);

    // Server pagination: navigate to page 2 (remaining 2 rows) and back
    await page.locator("[data-booking-page-next]").click();
    await expect(page.locator("[data-booking-row]")).toHaveCount(2);
    await page.locator("[data-booking-page-prev]").click();
    await expect(page.locator("[data-booking-row]")).toHaveCount(10);

    // Status filter
    await status.selectOption("cancelled");
    await expect(count).toHaveText("1");
    await expect(
      page.locator("[data-booking-row='pbooking_0006']"),
    ).toContainText("MSR-20261205-1006");
    await page.getByRole("button", { name: labels.filters.reset }).click();
    await expect(count).toHaveText("12");
    await expect(status).toHaveValue("all");

    // Debounced search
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

    await search.fill("no-such-booking");
    await expect(count).toHaveText("0");
    await expect(page.locator("[data-booking-row]")).toHaveCount(0);
    await expect(page.getByText(labels.noMatchesTitle)).toBeVisible();

    await page.getByRole("button", { name: labels.filters.reset }).click();
    await expect(count).toHaveText("12");
    await expect(search).toHaveValue("");
    await expectCleanAccountUrl(page, locale, "/account/bookings");
  });

  test(`keeps mobile account navigation and booking receipts usable without overflow in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    await setupAuthenticatedAccount(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${locale}/account`);
    await expectNoHorizontalOverflow(page);

    const trigger = page.locator("[data-account-menu-trigger]");
    await trigger.click();

    const drawer = page.locator("dialog[open]");
    await expect(drawer).toBeVisible();
    await expect(drawer.locator("[data-account-nav-item]")).toHaveCount(3);
    await expect(drawer.locator("[data-account-corporate-link]")).toHaveCount(
      0,
    );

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

    const card = bookingSurface(page, 375, "pbooking_0003");
    const cardTrigger = card.locator("[data-booking-details-trigger]");
    await cardTrigger.click();
    const receipt = page.locator("[data-booking-dialog]");
    await expect(receipt).toBeVisible();
    await expect(receipt).toContainText("MSR-20261222-1003");
    await expect(receipt).toContainText("RCP-202612-1003");
    await expect(receipt).toContainText("Visa •••• 4242");
    await expectNoHorizontalOverflow(page);

    await page.keyboard.press("Escape");
    await expect(receipt).toBeHidden();
    await expect(cardTrigger).toBeFocused();
    await expectCleanAccountUrl(page, locale, "/account/bookings");
  });

  test(`edits profile via live PATCH /profile, persists across reload, and handles password change in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].account;
    const copy = labels.profile;
    const { accountMock } = await setupAuthenticatedAccount(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/${locale}/account/profile`);
    await expectCleanAccountUrl(page, locale, "/account/profile");

    const fullName = page.locator("[data-profile-full-name]");
    const phone = page.locator("[data-profile-phone]");
    const phoneCountry = page.getByRole("combobox", {
      name: copy.profileCard.countryCode,
    });
    await expect(fullName).toHaveValue(E2E_DEFAULT_PROFILE.fullName);
    await expect(phoneCountry).toHaveValue("+20");
    await expect(phone).toHaveValue("0100 123 4567");
    await expect(page.locator("[data-profile-email]")).toHaveAttribute(
      "readonly",
      "",
    );
    await expect(page.locator("[data-profile-email]")).toHaveAttribute(
      "aria-readonly",
      "true",
    );
    await expect(
      page.getByText(copy.profileCard.singleIdentityNotice),
    ).toBeVisible();
    await expect(page.locator("[data-profile-email-verified]")).toBeVisible();
    await expect(
      page.locator("[data-profile-method='email-password']"),
    ).toContainText(copy.securityCard.methods.connected);
    await expect(page.locator("[data-profile-method='google']")).toContainText(
      copy.securityCard.methods.notConnected,
    );

    // Update name and clear phone (optional phone clearing -> phone: null)
    await fullName.fill("Nour Hassan");
    await phone.fill("");
    await page.getByRole("button", { name: copy.profileCard.save }).click();
    await expect(page.locator("[data-profile-save-status]")).toContainText(
      copy.profileCard.saved,
    );
    const updatedGreeting = labels.shell.greeting.replace(
      "{name}",
      "Nour Hassan",
    );
    await expect(page.locator("[data-account-greeting]")).toHaveText(
      updatedGreeting,
    );

    // Persists across full page reload via live API
    await page.reload();
    await expect(page.locator("[data-account-greeting]")).toHaveText(
      updatedGreeting,
    );
    await expect(page.locator("[data-profile-full-name]")).toHaveValue(
      "Nour Hassan",
    );
    await expect(page.locator("[data-profile-phone]")).toHaveValue("");

    // Password change error paths + success
    const current = page.locator("[data-profile-current-password]");
    const next = page.locator("[data-profile-new-password]");
    const confirm = page.locator("[data-profile-confirm-password]");
    const submit = page.getByRole("button", { name: copy.password.submit });

    await current.fill("WrongPass1!");
    await next.fill("NewStrongPass9!");
    await confirm.fill("NewStrongPass9!");
    await submit.click();
    await expect(
      page.getByText(copy.password.errors.wrongCurrentPassword),
    ).toBeVisible();

    accountMock.setPasswordMode("concurrent_409");
    await current.fill("CurrentPass1!");
    await submit.click();
    await expect(page.locator("[data-profile-password-error]")).toContainText(
      copy.password.errors.concurrentChange,
    );

    accountMock.setPasswordMode("success");
    await submit.click();
    await expect(page.locator("[data-profile-password-status]")).toContainText(
      copy.password.saved,
    );
    await expect(current).toHaveValue("");
    await expect(next).toHaveValue("");
    await expect(confirm).toHaveValue("");
    await expectNoHorizontalOverflow(page);

    await page.locator("[data-profile-sign-out]").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/login$`));
    await expectCleanAccountUrl(page, locale, "/login");
  });
}

test("profile rejects code symbols in full name inline and never patches the account email", async ({
  page,
}) => {
  const copy = en.account.profile;
  await setupAuthenticatedAccount(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  const patches: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "PATCH" &&
      request.url().includes("/api/v1/account/profile")
    ) {
      patches.push(request.postData() ?? "");
    }
  });

  await page.goto("/en/account/profile");
  const email = page.locator("[data-profile-email]");
  await expect(email).toHaveValue(E2E_DEFAULT_PROFILE.email);
  await expect(email).toHaveAttribute("readonly", "");
  await expect(email).toHaveAttribute("aria-readonly", "true");
  await expect(
    page.getByText(copy.profileCard.singleIdentityNotice),
  ).toBeVisible();

  const fullName = page.locator("[data-profile-full-name]");
  await fullName.fill("<script>alert(1)</script>");
  await page.getByRole("button", { name: copy.profileCard.save }).click();
  await expect(
    page.locator("[data-profile-card='information'] [role='alert']"),
  ).toContainText(copy.profileCard.errors.fullNameInvalidChars);
  await expect(fullName).toHaveAttribute("aria-invalid", "true");
  await expect(fullName).toBeFocused();
  expect(patches).toEqual([]);

  // Hyphenated and accented names remain valid and PATCH only fullName/phone.
  const savedResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().includes("/api/v1/account/profile"),
  );
  await fullName.fill("Élodie Lefèvre");
  await page.getByRole("button", { name: copy.profileCard.save }).click();
  await savedResponse;
  await expect(page.locator("[data-profile-save-status]")).toContainText(
    copy.profileCard.saved,
  );
  expect(patches).toHaveLength(1);
  const sentPayload = JSON.parse(patches[0] ?? "{}") as Record<string, unknown>;
  expect(sentPayload.fullName).toBe("Élodie Lefèvre");
  expect(sentPayload).not.toHaveProperty("email");
});

test("renders conditional corporate dashboard link when user has active corporate membership", async ({
  page,
}) => {
  const authMock = await installAuthApiMock(page, {
    initialUser: MOCK_CORPORATE_USER,
  });
  await installAccountApiMock(page, {
    initialProfile: {
      id: MOCK_CORPORATE_USER.id,
      email: MOCK_CORPORATE_USER.email,
      fullName: MOCK_CORPORATE_USER.fullName,
      phone: MOCK_CORPORATE_USER.phone,
      memberships: MOCK_CORPORATE_USER.memberships,
    },
    syncAuthUser: (user) => authMock.setCurrentUser(user),
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account");

  const corpLink = page.locator("[data-account-corporate-link]");
  await expect(corpLink).toBeVisible();
  await expect(corpLink).toHaveAttribute("href", "/en/dashboard");
  await expect(page.locator("[data-role-option]")).toHaveCount(0);
});

test("shows neutral unverified badge and OAuth-only notice for passwordless Google users", async ({
  page,
}) => {
  await installAuthApiMock(page, {
    initialUser: {
      ...MOCK_PERSONAL_USER,
      phone: null,
      emailVerified: false,
      emailVerifiedAt: null,
    },
  });
  await installAccountApiMock(page, {
    initialProfile: {
      phone: null,
      emailVerified: false,
      emailVerifiedAt: null,
      hasPassword: false,
      googleLinked: true,
      signInMethods: [
        { id: "email-password", linked: false },
        { id: "google", linked: true },
      ],
    },
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account/profile");

  await expect(page.locator("[data-profile-email-verified]")).toHaveCount(0);
  await expect(page.locator("[data-profile-email-unverified]")).toBeVisible();
  await expect(
    page.locator("[data-profile-password-oauth-only]"),
  ).toBeVisible();
  await expect(page.locator("[data-profile-current-password]")).toHaveCount(0);
});

test("opens authoritative receipt dialog, prints formal receipt sheet with card metadata and restores focus", async ({
  page,
}) => {
  const accountLabels = en.account;
  const labels = accountLabels.bookings;
  await setupAuthenticatedAccount(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account/bookings");
  await page.evaluate(() => {
    (window as unknown as { __printCalls: number }).__printCalls = 0;
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls += 1;
    };
  });

  const row = page.locator("[data-booking-row='pbooking_0003']");
  const trigger = row.locator("[data-booking-details-trigger]");
  await trigger.click();

  const dialog = page.locator("[data-booking-dialog]");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("MSR-20261222-1003");
  await expect(dialog).toContainText("RCP-202612-1003");
  await expect(dialog).toContainText("Visa •••• 4242");
  await expect(dialog).toContainText("$240");

  const printSheet = page.locator("[data-receipt-print]");
  await expect(printSheet).toBeHidden();
  await expect(printSheet).toContainText("RCP-202612-1003");
  await expect(printSheet).toContainText("Visa •••• 4242");
  await expect(printSheet).not.toContainText(/Simulated preview/i);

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

  await page.emulateMedia({ media: "screen" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("clears a staged corporate handoff before opening a personal booking", async ({
  page,
}) => {
  await setupCorporateSession(page, E2E_ADMIN_USER);
  await installAccountApiMock(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/dashboard");
  await expect(page.locator("[data-corporate-overview]")).toBeVisible();
  await page.locator("[data-create-trip]").click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(page.locator("[data-corporate-context]")).toBeVisible();

  await page.goto("/en/account");
  await expect(page.locator("[data-corporate-context]")).toHaveCount(0);

  await page.locator("[data-account-book-trip]").click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(page.locator("[data-corporate-context]")).toHaveCount(0);
  await expectCleanAccountUrl(page, "en", "/booking");

  await page.goto("/en/account");
  await page.locator("[data-book-new-trip]").click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(page.locator("[data-corporate-context]")).toHaveCount(0);
});

test("cancels a future personal booking through confirmation dialog while keeping payment paid", async ({
  page,
}) => {
  await installAuthApiMock(page, {
    initialUser: {
      ...MOCK_PERSONAL_USER,
      phone: E2E_DEFAULT_PROFILE.phone,
    },
  });
  await installAccountApiMock(page, {
    bookings: [
      {
        booking: {
          id: "pbooking_future_cancel",
          reference: "MSR-20290115-3001",
          receiptReference: "RCP-202901-3001",
          status: "booked",
          paymentStatus: "paid",
          service: "pointToPoint",
          timing: "scheduled",
          pickupLocation: "Cairo International Airport",
          dropoffLocation: "Zamalek",
          hours: null,
          scheduledAt: "2029-01-15T12:00:00.000Z",
          bookedAt: "2026-12-20T09:15:00.000Z",
          vehicleClassSlug: "executive-sedan",
          vehicleClassName: "Executive Sedan",
          vehicleModel: "Mercedes-Benz E-Class",
          pricingKind: "customQuote",
          packageId: null,
          fareCents: 18000,
          currency: "USD",
          contactName: E2E_DEFAULT_PROFILE.fullName,
          contactEmail: E2E_DEFAULT_PROFILE.email,
          contactPhone: "+201001234567",
          passengerName: E2E_DEFAULT_PROFILE.fullName,
          passengerPhone: null,
          isAirportPickup: true,
          flightNumber: "MS985",
          receipt: {
            id: "rcp_future_cancel",
            receiptReference: "RCP-202901-3001",
            amountCents: 18000,
            currency: "USD",
            issuedAt: "2026-12-20T09:15:00.000Z",
          },
        },
        cardBrand: "visa",
        cardLast4: "4242",
      },
    ],
  });

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account/bookings");
  const row = page.locator('[data-booking-row="pbooking_future_cancel"]');
  await expect(row).toBeVisible();
  await row.locator("[data-booking-details-trigger]").click();

  const dialog = page.locator("[data-booking-dialog]");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-booking-cancel-trigger]")).toBeVisible();
  await dialog.locator("[data-booking-cancel-trigger]").click();

  const confirmDialog = page.locator("[data-cancel-booking-dialog]");
  await expect(confirmDialog).toBeVisible();
  await expect(confirmDialog).toContainText("MSR-20290115-3001");
  await expect(confirmDialog).toContainText(
    en.account.bookings.cancel.refundNotice,
  );
  await confirmDialog.locator("[data-cancel-booking-confirm]").click();

  await expect(confirmDialog).toBeHidden();
  await expect(
    dialog.locator("[data-cancel-booking-notice='success']"),
  ).toContainText(en.account.bookings.cancel.success);
  await expect(dialog).toContainText(en.account.status.cancelled);
  await expect(dialog).toContainText(en.account.paymentStatus.paid);
  await expect(dialog.locator("[data-receipt-dialog-card]")).toContainText(
    "Visa •••• 4242",
  );
  await expect(dialog.locator("[data-booking-cancel-trigger]")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(row).toContainText(en.account.status.cancelled);
});

test("blocks demo account booking cancellation with localized restriction notice", async ({
  page,
}) => {
  await installAuthApiMock(page, {
    initialUser: {
      ...MOCK_PERSONAL_USER,
      email: "demo@masar.test",
      phone: E2E_DEFAULT_PROFILE.phone,
    },
  });
  await installAccountApiMock(page, {
    initialProfile: { email: "demo@masar.test" },
    cancelMode: "demo_restricted_403",
    bookings: [
      {
        booking: {
          id: "pbooking_demo_cancel",
          reference: "MSR-20290115-3002",
          receiptReference: "RCP-202901-3002",
          status: "booked",
          paymentStatus: "paid",
          service: "pointToPoint",
          timing: "scheduled",
          pickupLocation: "Heliopolis",
          dropoffLocation: "New Cairo",
          hours: null,
          scheduledAt: "2029-01-15T12:00:00.000Z",
          bookedAt: "2026-12-20T09:15:00.000Z",
          vehicleClassSlug: "executive-sedan",
          vehicleClassName: "Executive Sedan",
          vehicleModel: "Mercedes-Benz E-Class",
          pricingKind: "customQuote",
          packageId: null,
          fareCents: 15000,
          currency: "USD",
          contactName: E2E_DEFAULT_PROFILE.fullName,
          contactEmail: "demo@masar.test",
          contactPhone: "+201001234567",
          passengerName: E2E_DEFAULT_PROFILE.fullName,
          passengerPhone: null,
          isAirportPickup: false,
          flightNumber: null,
          receipt: {
            id: "rcp_demo_cancel",
            receiptReference: "RCP-202901-3002",
            amountCents: 15000,
            currency: "USD",
            issuedAt: "2026-12-20T09:15:00.000Z",
          },
        },
        cardBrand: "visa",
        cardLast4: "4242",
      },
    ],
  });

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/ar/account/bookings");
  const row = page.locator('[data-booking-row="pbooking_demo_cancel"]');
  await row.locator("[data-booking-details-trigger]").click();

  const dialog = page.locator("[data-booking-dialog]");
  await dialog.locator("[data-booking-cancel-trigger]").click();
  await page.locator("[data-cancel-booking-confirm]").click();

  await expect(
    dialog.locator("[data-cancel-booking-code='DEMO_ACCOUNT_RESTRICTED']"),
  ).toContainText(ar.account.bookings.cancel.errors.demoAccountRestricted);
  await expect(row).toContainText(ar.account.status.booked);
});

test("shows clean empty state without Page 1 of 0 for symbols-only bookings search", async ({
  page,
}) => {
  await setupAuthenticatedAccount(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account/bookings");
  const search = page.locator("[data-booking-search]");
  await expect(search).toBeVisible();

  for (const term of ["-", "---", "!!!", "<script>"]) {
    await search.fill(term);
    await expect(
      page.getByText(en.account.bookings.noMatchesTitle),
    ).toBeVisible();
    await expect(page.locator("[data-booking-pagination]")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("Page 1 of 0");
  }
});
