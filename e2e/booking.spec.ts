import { test, expect } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAuthApiMock, MOCK_CORPORATE_USER } from "./helpers/auth-mock";
import { installBookingApiMock } from "./helpers/booking-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

for (const [locale, messages] of Object.entries({ ar, en, fr })) {
  const labels = messages.deferred.booking.journey;
  test(`trip search and vehicle selection work via live API contract in ${locale}`, async ({
    page,
  }) => {
    await installAuthApiMock(page);
    await installBookingApiMock(page);
    await page.setViewportSize({
      width: locale === "en" ? 1280 : 360,
      height: 800,
    });
    const leakedUrls: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("PrivateTrip")) {
        leakedUrls.push(r.url());
      }
    });
    await page.goto("/" + locale + "/booking");
    const form = page.locator("main form");
    const pickup = form.getByRole("textbox", { name: labels.pickup });
    await form.getByRole("button", { name: labels.next }).click();
    await expect(pickup).toBeFocused();
    await expect(pickup).toHaveAttribute("aria-invalid", "true");
    await pickup.fill("PrivateTrip");
    await form.getByRole("button", { name: labels.hourly }).click();
    await form.getByRole("button", { name: labels.onDemand }).click();
    await expect(form.getByText(labels.notice)).toBeVisible();
    const hours = form.getByRole("spinbutton", { name: labels.hours });
    await hours.fill("3");
    const summary = page.locator("[data-booking-summary-desktop] dl");
    await expect(summary).toContainText("PrivateTrip");
    await hours.press("Enter");
    await expect(
      page.getByRole("heading", { name: labels.vehicle }),
    ).toBeFocused();
    await expect(page.getByText(labels.onDemandClassOnly)).toBeVisible();
    await expect(
      page.getByRole("button", { name: labels.selectClass }).first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: labels.selectClass })
      .first()
      .click();
    await expect(summary).toContainText(labels.classes["executive-sedan"]);
    await expect(form).toHaveCount(0);
    await page
      .locator("main")
      .getByRole("button", { name: labels.back, exact: true })
      .click();
    await expect(pickup).toHaveValue("PrivateTrip");
    await expect(hours).toHaveValue("3");
    await expect(page).toHaveURL(new RegExp("/" + locale + "/booking$"));
    expect(leakedUrls).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test("homepage search bar and package cards transfer valid context without URL leakage", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installBookingApiMock(page);
  const { bookingBar, packages } = en.home;
  const labels = en.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.goto("/en");
  const hero = page.locator("[data-home-hero]");
  await expect(hero).not.toContainText(bookingBar.requiresJavaScript);
  await expect(hero).toContainText(bookingBar.previewNotice);
  await hero.getByRole("button", { name: bookingBar.submit }).click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(
    page.locator("main form").getByRole("textbox", { name: labels.pickup }),
  ).toHaveValue("");

  await page.goto("/en");
  await expect(hero).not.toContainText(bookingBar.requiresJavaScript);
  await hero.getByLabel(bookingBar.pickupLabel).fill("Cairo Terminal 3");
  await hero.getByLabel(bookingBar.destinationLabel).fill("Four Seasons Nile");
  await hero.getByRole("button", { name: bookingBar.submit }).click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  expect(new URL(page.url()).search).toBe("");
  await expect(
    page.locator("main form").getByRole("textbox", { name: labels.pickup }),
  ).toHaveValue("Cairo Terminal 3");
  await expect(
    page
      .locator("main form")
      .getByRole("textbox", { name: labels.destination }),
  ).toHaveValue("Four Seasons Nile");

  await page.goto("/en");
  await page
    .locator('section[aria-labelledby="packages-title"]')
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  expect(new URL(page.url()).search).toBe("");
  await expect(page.locator("main")).toContainText(labels.packageSelected);
  await expect(
    page
      .locator("main form")
      .getByRole("textbox", { name: labels.destination }),
  ).toHaveValue(packages.pyramids);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("keeps trip input disabled", async ({ page }) => {
    await page.goto("/en/booking");
    await expect(
      page.getByText(en.deferred.booking.journey.noJs),
    ).toBeVisible();
    await expect(page.locator("main form input").first()).toBeDisabled();
  });
});

for (const locale of ["ar", "en", "fr"] as const) {
  test(`completes review, hold, payment and confirmation edge cases via APIs in ${locale}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await installAuthApiMock(page);
    const { state, expireNextPayment, failNextPayment, cancelNextPayment } =
      await installBookingApiMock(page);
    const l = { ar, en, fr }[locale].deferred.booking.journey;
    const main = page.locator("main");
    const button = (name: string) =>
      main.getByRole("button", { name, exact: true }).first();
    const contactName = "Omar Hassan";
    const contactEmail = "omar@example.com";
    const contactPhone = "+201001234567";
    const pickup = "Airport SIMULATE_PRICE_CHANGE";
    const leakedUrls: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (
        url.includes("MSR-") ||
        url.includes("RCP-") ||
        url.includes(encodeURIComponent(contactEmail)) ||
        url.includes(contactEmail)
      ) {
        leakedUrls.push(url);
      }
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(
      locale === "ar"
        ? { width: 375, height: 812 }
        : { width: 1280, height: 900 },
    );
    const expectNoOverflow = async (stage: string) => {
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${locale} horizontal overflow at ${stage}`,
      ).toBe(true);
    };
    await page.goto(`/${locale}/booking`);
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await expectNoOverflow("trip");
    await main.locator("#trip-pickup").fill(pickup);
    await main.locator("#trip-destination").fill("Hotel");
    await button(l.onDemand).click();
    await button(l.next).click();
    await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
    await expectNoOverflow("vehicle");
    await button(l.selectClass).click();
    await button(l.continueNextMilestone).click();
    await expect(main.getByRole("heading", { name: l.gateway })).toBeFocused();
    await expectNoOverflow("gateway");

    await button(l.guest).click();
    await expect(main.locator("#name")).toBeVisible();
    await expectNoOverflow("details");
    await expect(main.locator("#email")).not.toHaveAttribute("readonly");
    await main.locator("#name").fill(contactName);
    await main.locator("#phone").fill(contactPhone);
    await main.locator("#email").fill(contactEmail);
    await expect(
      main.locator("[data-booking-summary-desktop] dl"),
    ).not.toContainText(contactName);
    await button(l.check).click();
    await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
    await expectNoOverflow("review");

    // Price increase requires explicit acceptance before a hold can be created.
    await expect(main.getByText(l.priceIncreasedBody)).toBeVisible();
    const createHold = button(l.createHold);
    const acceptPrice = main.getByRole("checkbox", {
      name: l.acceptPriceChange,
    });
    await expect(createHold).toBeDisabled();
    await acceptPrice.check();
    await expect(createHold).toBeEnabled();
    await createHold.click();
    await expect(main.getByRole("heading", { name: l.payment })).toBeFocused();
    await expectNoOverflow("payment");

    // Back navigation releases the active hold via DELETE /api/v1/booking/holds/:id.
    const firstHoldCount = state.holdRequests.length;
    expect(firstHoldCount).toBe(1);
    expect(state.holdRequests[0]?.contactEmail).toBe(contactEmail);
    await button(l.back).click();
    await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
    await expect
      .poll(() => state.releasedHoldIds.length)
      .toBeGreaterThanOrEqual(1);

    // Since the updated fare was already accepted before hold creation, revalidation now confirms it as valid.
    await expect(main.getByText(l.revalidationReadyTitle)).toBeVisible();
    await button(l.createHold).click();
    await expect(main.getByRole("heading", { name: l.payment })).toBeFocused();

    // Backend 410 HOLD_EXPIRED moves UI cleanly to expired state and allows renewal.
    expireNextPayment();
    await button(l.payNow).click();
    await expect(main.getByText(l.holdExpiredBody)).toBeVisible();
    await expect(button(l.payNow)).toBeDisabled();
    await expect(button(l.renewHold)).toBeEnabled();
    await button(l.renewHold).click();
    await expect(main.getByText(l.holdActiveLabel)).toBeVisible();
    await expect(button(l.payNow)).toBeEnabled();

    // Production build hides simulation outcome controls while keeping sandbox notice visible.
    await expect(main.getByText(l.simulationCheckoutNotice)).toBeVisible();
    await expect(
      main.locator("[data-payment-simulation-controls]"),
    ).toHaveCount(0);

    // Server-injected cancellation and failure both keep the active hold intact and rotate Idempotency-Key.
    cancelNextPayment();
    await button(l.payNow).click();
    await expect(main.getByText(l.errors.paymentCancelled)).toBeVisible();
    await expect(main.getByText(l.holdActiveLabel)).toBeVisible();

    failNextPayment();
    await button(l.retryPayment).click();
    await expect(main.getByText(l.errors.paymentFailed)).toBeVisible();
    await expect(main.getByText(l.holdActiveLabel)).toBeVisible();

    await button(l.retryPayment).click();
    await expect(
      main.getByRole("heading", { name: l.confirmation }),
    ).toBeFocused();
    await expectNoOverflow("confirmation");

    // Verify Idempotency-Key was rotated, guest X-Hold-Token sent, and simulateOutcome omitted.
    const keys = state.paymentRequests.map((req) => req.idempotencyKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(state.paymentRequests.every((req) => req.guestHoldToken)).toBe(true);
    expect(
      state.paymentRequests.every((req) => !("simulateOutcome" in req.body)),
    ).toBe(true);

    // Receipt renders authoritative MSR- and RCP- references.
    const referenceLocator = main
      .locator('p[dir="ltr"]')
      .filter({ hasText: /^MSR-/ });
    await expect(referenceLocator).toHaveCount(1);
    const reference = (await referenceLocator.textContent())?.trim() ?? "";
    expect(reference).toMatch(/^MSR-\d{8}-\d{4}$/);
    const receiptLocator = main.locator("[data-receipt-reference]");
    await expect(receiptLocator).toHaveText(/^RCP-\d{6}-\d{4}$/);
    await expect(receiptLocator).toHaveAttribute("dir", "ltr");

    expect(new URL(page.url()).search).toBe("");
    const storedAfterConfirmation = await page.evaluate(() =>
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
    );
    for (const sensitive of [
      reference,
      contactName,
      contactEmail,
      contactPhone,
    ]) {
      expect(storedAfterConfirmation).not.toContain(sensitive);
    }
    expect(leakedUrls).toEqual([]);
  });
}

test("blocks invalid card last-4 inline and shows the entered 5555 on confirmation and receipt", async ({
  page,
}) => {
  await installAuthApiMock(page);
  const { state } = await installBookingApiMock(page);
  const l = en.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await main.locator("#trip-pickup").fill("Cairo International Airport");
  await main.locator("#trip-destination").fill("Four Seasons Nile Plaza");
  await main.locator("#trip-date").fill("2028-07-10");
  await main.locator("#trip-time").fill("12:00");
  await button(l.next).click();
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();
  await button(l.guest).click();
  await main.locator("#name").fill("Omar Hassan");
  await main.locator("#phone").fill("+201001234567");
  await main.locator("#email").fill("omar@example.com");
  await button(l.check).click();
  await expect(button(l.createHold)).toBeEnabled();
  await button(l.createHold).click();
  await expect(main.getByRole("heading", { name: l.payment })).toBeFocused();

  const last4 = main.locator("#card-last4");
  await expect(last4).toHaveValue("4242");
  await last4.fill("12ab");
  await expect(last4).toHaveValue("12ab");
  await expect(last4).toHaveAttribute("aria-invalid", "true");
  await expect(main.getByText(l.errors.cardLast4Invalid)).toBeVisible();
  await button(l.payNow).click();
  await expect(last4).toBeFocused();
  expect(state.paymentRequests).toHaveLength(0);
  await expect(main.getByRole("heading", { name: l.confirmation })).toHaveCount(
    0,
  );

  await last4.fill("5555");
  await expect(last4).not.toHaveAttribute("aria-invalid", "true");
  await expect(main.getByText(l.errors.cardLast4Invalid)).toHaveCount(0);
  await button(l.payNow).click();

  await expect(
    main.getByRole("heading", { name: l.confirmation }),
  ).toBeFocused();
  await expect(main.getByText("VISA •••• 5555")).toBeVisible();
  await expect(main.getByText(/4242/)).toHaveCount(0);
  expect(state.paymentRequests).toHaveLength(1);
  expect(state.paymentRequests[0]?.body.paymentMethod).toEqual({
    type: "card",
    brand: "visa",
    last4: "5555",
  });
});

test("authenticated corporate member books scheduled model under corporate scope and sees RCP receipt", async ({
  page,
}) => {
  await installAuthApiMock(page, { initialUser: MOCK_CORPORATE_USER });
  const { state } = await installBookingApiMock(page);
  const l = en.deferred.booking.journey;
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await expect(main.locator("[data-booking-scope-switcher]")).toBeVisible();
  await button(l.corporateScope).click();
  await expect(main.locator("[data-corporate-context]")).toBeVisible();

  await main.locator("#trip-pickup").fill("Cairo International Airport");
  await main.locator("#trip-destination").fill("Four Seasons Nile Plaza");
  await main.locator("#trip-date").fill("2028-07-10");
  await main.locator("#trip-time").fill("12:00");
  await button(l.next).click();

  await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
  await button(l.selectClass).click();
  await main.getByRole("button", { name: /Mercedes-Benz E-Class/ }).click();
  await button(l.continueNextMilestone).click();

  // Signed-in corporate user skips gateway and sees locked, prefilled contact fields.
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.locator("#email")).toHaveValue(MOCK_CORPORATE_USER.email);
  await expect(main.locator("#email")).toHaveAttribute("readonly", "");
  await expect(main.locator("#email")).toHaveAttribute("aria-readonly", "true");
  await expect(main.getByText(l.emailLockedHint)).toBeVisible();
  await button(l.check).click();

  await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
  await expect(main.getByText(l.revalidationReadyTitle)).toBeVisible();
  await button(l.createHold).click();

  expect(state.holdRequests[0]).toMatchObject({
    scope: "corporate",
    organizationId: MOCK_CORPORATE_USER.memberships[0]!.organizationId,
    vehicleClassId: "executive-sedan",
    vehicleModelId: "mercedes-e-class",
    contactEmail: MOCK_CORPORATE_USER.email,
  });

  await expect(main.getByRole("heading", { name: l.payment })).toBeFocused();
  await button(l.payNow).click();

  await expect(
    main.getByRole("heading", { name: l.confirmation }),
  ).toBeFocused();
  await expect(main.locator("[data-receipt-reference]")).toHaveText(
    /^RCP-\d{6}-\d{4}$/,
  );
  await expect(main.getByText("Nukhba Executive Group")).toBeVisible();
  await expect(
    main.getByRole("link", { name: l.viewCorporateTrips }),
  ).toHaveAttribute("href", "/en/dashboard/trips");
});

test("dedicated booking shell, desktop split and collapsible Arabic mobile summary", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installBookingApiMock(page);
  const l = en.deferred.booking.journey;
  const bookingCopy = en.deferred.booking;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    bookingCopy.title,
  );
  const desktopStepper = main.locator("[data-booking-stepper-desktop]");
  await expect(desktopStepper).toBeVisible();
  await expect(desktopStepper.locator("li")).toHaveCount(7);
  await expect(desktopStepper.locator('li[aria-current="step"]')).toContainText(
    l.trip,
  );
  const sidebar = main.locator("[data-booking-summary-desktop]");
  const card = main.locator("[data-booking-step-card]");
  const cardBox = await card.boundingBox();
  const sidebarBox = await sidebar.boundingBox();
  expect(sidebarBox!.x).toBeGreaterThan(cardBox!.x);

  const arLabels = ar.deferred.booking.journey;
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ar/booking");
  const arMain = page.locator("main");
  const mobileSummary = arMain.locator("[data-booking-mobile-summary]");
  await expect(mobileSummary).toBeVisible();
  const toggle = mobileSummary.locator("[data-booking-summary-toggle]");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(mobileSummary.locator("dl")).toContainText(arLabels.service);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("review quick edit links, guest gateway skip and guest sign-in switch", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installBookingApiMock(page);
  const l = en.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await main.locator("#trip-pickup").fill("Airport");
  await main.locator("#trip-destination").fill("Hotel");
  await button(l.onDemand).click();
  await button(l.next).click();
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();
  await button(l.guest).click();
  await expect(main.locator("#email")).not.toHaveAttribute("readonly");
  await main.locator("#name").fill("Omar Hassan");
  await main.locator("#phone").fill("+201001234567");
  await main.locator("#email").fill("guest@example.com");
  await button(l.check).click();
  await expect(main.getByText(l.revalidationReadyTitle)).toBeVisible();

  // Quick edit details then switch to gateway and sign in with real BE-002 login mock
  await main
    .getByRole("button", { name: `${l.edit} ${l.details}`, exact: true })
    .click();
  await button(l.switchToSignIn).click();
  await expect(main.getByRole("heading", { name: l.gateway })).toBeFocused();
  await main.locator("#username").fill("omar@example.com");
  await main.locator("#password").fill("StrongPass123");
  await button(l.login).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  // Signing in overwrites the stale guest email with the locked account email.
  await expect(main.locator("#email")).toHaveValue("omar@example.com");
  await expect(main.locator("#email")).toHaveAttribute("readonly", "");
  await expect(main.locator("#email")).toHaveAttribute("aria-readonly", "true");
});

test("delayed /auth/me gates the booking gateway, then auto-advances to details with a locked account email", async ({
  page,
}) => {
  await installAuthApiMock(page, {
    initialUser: MOCK_CORPORATE_USER,
    meDelayMs: 3000,
  });
  await installBookingApiMock(page);
  const l = en.deferred.booking.journey;
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await main.locator("#trip-pickup").fill("Airport");
  await main.locator("#trip-destination").fill("Hotel");
  await button(l.onDemand).click();
  await button(l.next).click();
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();

  await expect(
    main.locator('[data-gateway-session-gate="loading"]'),
  ).toBeVisible();
  await expect(main.getByText(en.auth.checkingSession)).toBeVisible();
  await expect(
    main.getByRole("button", { name: l.guest, exact: true }),
  ).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: l.login, exact: true }),
  ).toHaveCount(0);

  await expect(main.getByRole("heading", { name: l.details })).toBeVisible({
    timeout: 6000,
  });
  await expect(main.locator("#email")).toHaveValue(MOCK_CORPORATE_USER.email);
  await expect(main.locator("#email")).toHaveAttribute("readonly", "");
  await expect(main.locator("#email")).toHaveAttribute("aria-readonly", "true");
});

test("rejects over-capacity counts and identical pickup/dropoff inline in Step 1", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installBookingApiMock(page);
  const l = en.deferred.booking.journey;
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await main.locator("#trip-pickup").fill("Cairo Airport");
  await main.locator("#trip-destination").fill("  cairo   airport ");
  await main.locator("#trip-passengers").fill("999");
  await main.locator("#trip-luggage").fill("999");
  await button(l.next).click();

  await expect(main.locator("#trip-destination-error")).toHaveText(
    l.sameLocation,
  );
  await expect(main.locator("#trip-passengers-error")).toHaveText(
    l.maxPassengersExceeded.replace("{max}", "6"),
  );
  await expect(main.locator("#trip-luggage-error")).toHaveText(
    l.maxLuggageExceeded.replace("{max}", "5"),
  );
  await expect(main.getByRole("heading", { name: l.trip })).toBeVisible();
  await expect(main.getByRole("heading", { name: l.vehicle })).toHaveCount(0);
  await expect(main.locator("#trip-destination")).toBeFocused();
  await expect(main.locator("#trip-passengers")).toHaveValue("999");

  await main.locator("#trip-destination").fill("Hotel");
  await main.locator("#trip-passengers").fill("6");
  await main.locator("#trip-luggage").fill("5");
  await button(l.onDemand).click();
  await button(l.next).click();
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
});

test("localizes Arabic Step 1 schedule overlay, formats USD with $/no double parens, and preserves Egyptian leading 0 on Edit/Back", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installBookingApiMock(page);
  const l = ar.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/ar/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await expect(main.locator("#trip-date")).toHaveAttribute(
    "min",
    /^\d{4}-\d{2}-\d{2}$/,
  );
  await main.locator("#trip-pickup").fill("مطار القاهرة الدولي");
  await main.locator("#trip-destination").fill("فندق رمسيس");
  await main.locator("#trip-date").fill("2028-09-20");
  await main.locator("#trip-time").fill("18:00");

  await expect(main.locator('[data-trip-field-display="date"]')).toHaveText(
    "20 سبتمبر 2028",
  );
  await expect(main.locator('[data-trip-field-display="time"]')).toHaveText(
    "06:00 مساءً",
  );

  const desktopSummary = main.locator("[data-booking-summary-desktop]");
  await expect(desktopSummary).toContainText("20 سبتمبر 2028");
  await expect(desktopSummary).toContainText("06:00 مساءً");
  await expect(desktopSummary).not.toContainText("2028-09-20");
  await expect(desktopSummary).not.toContainText("18:00");

  await button(l.next).click();
  await button(l.selectClass).click();
  await expect(desktopSummary).toContainText("$");
  await expect(desktopSummary).not.toContainText("US$");
  await expect(desktopSummary).not.toContainText("))");

  await button(l.continueNextMilestone).click();
  await button(l.guest).click();
  await main.locator("#name").fill("Omar Hassan");
  await main.locator("#phone").fill("01000000000");
  await main.locator("#email").fill("omar@example.com");
  await button(l.check).click();

  await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
  await expect(main).toContainText("+201000000000");
  await expect(main).toContainText("$");
  await expect(main).not.toContainText("US$");
  await expect(main).not.toContainText("))");

  await main.getByRole("button", { name: `${l.edit} ${l.details}` }).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.locator("#phone-country")).toHaveValue("+20");
  await expect(main.locator("#phone")).toHaveValue("01000000000");
});

test("persists non-PII draft across reload, clamps details step to vehicle with fresh search, and stores no PII", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installBookingApiMock(page);
  let searchRequestCount = 0;
  page.on("request", (req) => {
    if (
      req.method() === "POST" &&
      req.url().includes("/api/v1/booking/search")
    ) {
      searchRequestCount += 1;
    }
  });
  const l = en.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  const button = (name: string) =>
    main.getByRole("button", { name, exact: true }).first();

  await main.locator("#trip-pickup").fill("Cairo International Airport");
  await main.locator("#trip-destination").fill("Four Seasons Nile Plaza");
  await main.locator("#trip-date").fill("2028-08-15");
  await main.locator("#trip-time").fill("14:30");
  await button(l.next).click();
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
  const initialSearchCount = searchRequestCount;
  expect(initialSearchCount).toBeGreaterThanOrEqual(1);

  // Reloading at Step 2 restores the trip and triggers a fresh vehicle search
  await page.reload();
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeVisible();
  await expect(main.locator("[data-booking-summary-desktop]")).toContainText(
    "Cairo International Airport",
  );
  await expect(main.locator("[data-booking-summary-desktop]")).toContainText(
    "Four Seasons Nile Plaza",
  );
  await expect
    .poll(() => searchRequestCount)
    .toBeGreaterThan(initialSearchCount);

  // Advance to details and enter PII, then reload: must clamp back to vehicle with ZERO PII stored
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();
  await button(l.guest).click();
  const contactName = "Nadia Mansour";
  const contactEmail = "nadia@example.com";
  const contactPhone = "+201009998877";
  await main.locator("#name").fill(contactName);
  await main.locator("#phone").fill(contactPhone);
  await main.locator("#email").fill(contactEmail);

  const storedBeforeReload = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(storedBeforeReload).not.toContain(contactName);
  expect(storedBeforeReload).not.toContain(contactEmail);
  expect(storedBeforeReload).not.toContain(contactPhone);
  expect(await page.evaluate(() => window.localStorage.length)).toBe(0);

  await page.reload();
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeVisible();
  await expect(main.locator("[data-booking-summary-desktop]")).toContainText(
    "Cairo International Airport",
  );
});
