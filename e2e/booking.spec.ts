import { test, expect } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

for (const [locale, messages] of Object.entries({ ar, en, fr })) {
  const labels = messages.deferred.booking.journey;
  test(`trip search and vehicle selection work without leaking data in ${locale}`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: locale === "en" ? 1280 : 360,
      height: 800,
    });
    const leaked: string[] = [];
    page.on("request", (r) => {
      if (
        r.url().includes("PrivateTrip") ||
        r.postData()?.includes("PrivateTrip")
      )
        leaked.push(r.url());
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
    expect(leaked).toEqual([]);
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
  const { bookingBar, packages } = en.home;
  const labels = en.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });

  // 1. Submitting empty homepage search bar does not carry placeholder text
  await page.goto("/en");
  const hero = page.locator("[data-home-hero]");
  await expect(hero).not.toContainText(bookingBar.requiresJavaScript);
  await expect(hero).toContainText(bookingBar.previewNotice);
  await expect(hero).not.toContainText("Interactive preview");
  await expect(hero).not.toContainText("launch in the next milestone");
  await hero.getByRole("button", { name: bookingBar.submit }).click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(
    page.locator("main form").getByRole("textbox", { name: labels.pickup }),
  ).toHaveValue("");

  // 2. Submitting filled homepage search bar carries valid trip details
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

  // 3. Selecting a package card carries package context and fixed package fare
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

for (const [locale, messages] of Object.entries({ ar, en, fr })) {
  test(
    "private access and passenger details in " + locale,
    async ({ page }) => {
      const l = messages.deferred.booking.journey;
      await page.setViewportSize({
        width: locale === "en" ? 1280 : 360,
        height: 820,
      });
      await page.goto("/" + locale + "/booking");
      const main = page.locator("main");
      const button = (name: string) =>
        main.getByRole("button", { name, exact: true }).first();
      await main.locator("#trip-pickup").fill("Airport");
      await main.locator("#trip-destination").fill("Hotel");
      await button(l.onDemand).click();
      await button(l.next).click();
      await expect(button(l.continueNextMilestone)).toBeDisabled();
      await button(l.selectClass).click();
      await button(l.continueNextMilestone).click();
      const leaks: string[] = [];
      page.on("request", (r) => {
        if (
          /PrivateExample|123456|test-only/.test(r.url() + (r.postData() ?? ""))
        )
          leaks.push("request");
      });
      const capture = async (stage: string) => {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (process.env.BOOKING_SCREENSHOTS)
          await main.locator("form").screenshot({
            path: ".reports/MASAR-008C/" + locale + "-" + stage + ".png",
          });
      };
      await capture("gateway");
      if (locale === "en") {
        await button(l.register).click();
        await main.locator("#username").fill("PrivateExample@example.com");
        await main.locator("#password").fill("test-only");
        await button(l.register).click();
        const digits = main.locator('input[id^="otp-"]');
        await expect(digits).toHaveCount(6);
        await expect(digits.first()).toBeFocused();
        await expect(button(messages.auth.resend)).toBeDisabled();
        await expect(main.getByRole("timer")).toHaveText(
          /^(01:00|00:[0-5]\d)$/,
        );
        await capture("otp");
        await digits.first().evaluate((input) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData("text/plain", "123456");
          input.dispatchEvent(
            new ClipboardEvent("paste", {
              clipboardData,
              bubbles: true,
              cancelable: true,
            }),
          );
        });
        await expect(digits.last()).toHaveValue("6");
        await button(messages.auth.verify).click();
      } else
        await button(locale === "ar" ? l.guest : messages.auth.google).click();
      await expect(main.getByText(l.detailsNotice)).toBeVisible();
      await expect(main.getByText(l.demo)).toHaveCount(0);
      await expect(main.locator("#email")).toHaveValue(
        locale === "en"
          ? "PrivateExample@example.com"
          : locale === "fr"
            ? "demo@example.com"
            : "",
      );
      await button(l.other).click();
      await main.locator("#airport").check();
      await capture("details");
      await button(l.check).click();
      await expect(main.locator("#name")).toBeFocused();
      const desktopSummary = main.locator("[data-booking-summary-desktop] dl");
      await expect(desktopSummary).not.toContainText("PrivateExample");
      await main.locator("#name").fill("PrivateExample");
      await main.locator("#phone").fill("+20123456789");
      if (locale === "ar")
        await main.locator("#email").fill("PrivateExample@example.com");
      await main.locator("#passengerName").fill("PrivateExample");
      await main.locator("#passengerPhone").fill("+33123456789");
      await button(l.check).click();
      await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
      await button(l.back).click();
      await expect(main.locator("#passengerName")).toHaveValue(
        "PrivateExample",
      );
      await expect(desktopSummary).toContainText(l.quotedAmount);
      await expect(page).toHaveURL(new RegExp("/" + locale + "/booking$"));
      expect(
        await page.evaluate(() =>
          JSON.stringify([localStorage, sessionStorage]),
        ),
      ).not.toMatch(/PrivateExample|123456|test-only/);
      expect(leaks).toEqual([]);
    },
  );
}

for (const locale of ["ar", "en", "fr"] as const) {
  test(`completes review, hold, payment and confirmation edge cases in ${locale}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const l = { ar, en, fr }[locale].deferred.booking.journey;
    const main = page.locator("main");
    const button = (name: string) =>
      main.getByRole("button", { name, exact: true }).first();
    const contactName = "Omar Hassan";
    const contactEmail = "omar@example.com";
    const contactPhone = "+201001234567";
    const pickup = "Airport SIMULATE_PRICE_CHANGE";
    const leaked: string[] = [];
    page.on("request", (request) => {
      const haystack = request.url() + " " + (request.postData() ?? "");
      if (
        haystack.includes("MSR-") ||
        haystack.includes(contactName) ||
        haystack.includes(contactEmail) ||
        haystack.includes(contactPhone)
      ) {
        leaked.push(haystack);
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

    if (locale === "en") {
      await button(en.auth.google).click();
      await expect(main.locator("#name")).toBeVisible();
      await expect(main.locator("#email")).toHaveValue("demo@example.com");
    } else {
      await button(l.guest).click();
      await expect(main.locator("#name")).toBeVisible();
    }
    await expectNoOverflow("details");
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
    let createHold = button(l.createHold);
    const acceptPrice = main.getByRole("checkbox", {
      name: l.acceptPriceChange,
    });
    await expect(createHold).toBeDisabled();
    await expect(acceptPrice).not.toBeChecked();

    // Leaving and re-entering review must not bypass explicit acceptance.
    await button(l.back).click();
    await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
    await button(l.check).click();
    await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
    await expect(main.getByText(l.priceIncreasedBody)).toBeVisible();
    createHold = button(l.createHold);
    await expect(createHold).toBeDisabled();
    await expect(acceptPrice).not.toBeChecked();

    await acceptPrice.check();
    await expect(createHold).toBeEnabled();
    await createHold.click();
    await expect(main.getByRole("heading", { name: l.payment })).toBeFocused();
    await expectNoOverflow("payment");
    await expect(main.getByText(l.simulationCheckoutNotice)).toBeVisible();
    await expect(main.getByText(l.simulationControls)).toBeVisible();
    await expect(main.getByRole("timer")).toBeVisible();
    for (const control of [
      l.paymentSuccessOption,
      l.paymentFailureOption,
      l.paymentCancellationOption,
      l.expireHoldNow,
    ]) {
      await expect(button(control)).toBeVisible();
    }

    // Expire the hold: stay on the payment step, block pay and renew.
    await button(l.expireHoldNow).click();
    await expect(main.getByText(l.holdExpiredBody)).toBeVisible();
    await expect(button(l.payNow)).toBeDisabled();
    await expect(button(l.renewHold)).toBeEnabled();
    await button(l.renewHold).click();
    await expect(main.getByText(l.holdActiveLabel)).toBeVisible();
    await expect(button(l.payNow)).toBeEnabled();

    // Cancellation and failure both keep the active hold intact for retry.
    await button(l.paymentCancellationOption).click();
    await button(l.payNow).click();
    await expect(main.getByText(l.paymentCancelledBody)).toBeVisible();
    await expect(main.getByText(l.holdActiveLabel)).toBeVisible();
    await expect(button(l.retryPayment)).toBeEnabled();

    await button(l.paymentFailureOption).click();
    await expect(button(l.paymentFailureOption)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await button(l.retryPayment).click();
    await expect(main.getByText(l.paymentFailedTitle)).toBeVisible();
    await expect(main.getByText(l.holdActiveLabel)).toBeVisible();
    await expect(button(l.retryPayment)).toBeEnabled();
    await button(l.paymentSuccessOption).click();
    await button(l.retryPayment).click();
    await expect(
      main.getByRole("heading", { name: l.confirmation }),
    ).toBeFocused();
    await expectNoOverflow("confirmation");

    // Verified receipt renders from the frozen confirmation snapshot.
    await expect(main.getByText(l.confirmationNoticeTitle)).toBeVisible();
    await expect(
      main.getByText(l.simulationBadge, { exact: true }),
    ).toBeVisible();
    await expect(main.getByText(l.paid, { exact: true })).toBeVisible();
    await expect(main.getByRole("button", { name: l.back })).toHaveCount(0);
    await expect(main.locator("[data-booking-receipt]")).toBeVisible();
    await expect(main.locator("[data-booking-summary-desktop]")).toHaveCount(0);
    await expect(main.locator("[data-booking-mobile-summary]")).toHaveCount(0);
    const referenceLocator = main
      .locator('p[dir="ltr"]')
      .filter({ hasText: /^MSR-/ });
    await expect(referenceLocator).toHaveCount(1);
    const reference = (await referenceLocator.textContent())?.trim() ?? "";
    expect(reference).toMatch(/^MSR-[A-Z0-9-]+$/);
    await expect(referenceLocator).toHaveAttribute("dir", "ltr");
    const receipt = main.locator("[data-booking-receipt] dl");
    for (const expected of [
      contactName,
      contactPhone,
      contactEmail,
      pickup,
      "Hotel",
      l.quotedAmount,
      l.customFare,
    ]) {
      await expect(receipt).toContainText(expected);
    }
    await page
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    await button(l.copyReference).click();
    await expect(main.getByText(l.copiedReference)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      reference,
    );

    // Zero PII or booking reference in URL, query string, Web Storage, or requests.
    expect(new URL(page.url()).search).toBe("");
    expect(page.url()).not.toContain(reference);
    const readStorage = async () =>
      page.evaluate(() =>
        JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
      );
    const storedAfterConfirmation = await readStorage();
    for (const sensitive of [
      reference,
      contactName,
      contactEmail,
      contactPhone,
    ]) {
      expect(storedAfterConfirmation).not.toContain(sensitive);
    }
    expect(leaked).toEqual([]);

    // Starting a new booking resets the draft and confirmation.
    await button(l.newBooking).click();
    await expect(main.getByRole("heading", { name: l.trip })).toBeFocused();
    await expect(main.locator("#trip-pickup")).toHaveValue("");
    await expect(main.locator("#trip-destination")).toHaveValue("");
    await expect(main.getByText(l.confirmationNoticeTitle)).toHaveCount(0);
    expect(new URL(page.url()).search).toBe("");
    expect(await readStorage()).not.toContain(reference);

    // A guest must re-authenticate; a signed-in customer keeps the session.
    await main.locator("#trip-pickup").fill("Airport");
    await main.locator("#trip-destination").fill("Hotel");
    await button(l.onDemand).click();
    await button(l.next).click();
    await button(l.selectClass).click();
    await button(l.continueNextMilestone).click();
    if (locale === "en") {
      await expect(
        main.getByRole("heading", { name: l.details }),
      ).toBeFocused();
      await expect(main.locator("#email")).toHaveValue("demo@example.com");
    } else {
      await expect(
        main.getByRole("heading", { name: l.gateway }),
      ).toBeFocused();
    }

    // Direct navigation cannot fabricate a confirmation.
    await page.goto(`/${locale}/booking?step=confirmation`);
    await expect(main.getByRole("heading", { name: l.trip })).toBeVisible();
    await expect(main.getByText(l.confirmationNoticeTitle)).toHaveCount(0);
    const tamperedUrl = new URL(page.url());
    expect(tamperedUrl.searchParams.get("step")).toBe("confirmation");
    for (const sensitive of [
      reference,
      contactName,
      contactEmail,
      contactPhone,
    ]) {
      expect(tamperedUrl.href).not.toContain(sensitive);
    }
  });
}

test("dedicated booking shell, desktop split and collapsible Arabic mobile summary", async ({
  page,
}) => {
  const l = en.deferred.booking.journey;
  const bookingCopy = en.deferred.booking;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/booking");
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    bookingCopy.title,
  );
  await expect(main).toContainText(bookingCopy.badge);
  await expect(main).toContainText(bookingCopy.description);
  await expect(main).not.toContainText("Booking preview");
  await expect(main).not.toContainText(
    "Explore the steps without making a reservation",
  );
  const desktopStepper = main.locator("[data-booking-stepper-desktop]");
  await expect(desktopStepper).toBeVisible();
  await expect(desktopStepper.locator("li")).toHaveCount(7);
  await expect(desktopStepper.locator('li[aria-current="step"]')).toContainText(
    l.trip,
  );
  await expect(main.locator("[data-booking-stepper-mobile]")).toBeHidden();
  await expect(main.locator("[data-booking-mobile-summary]")).toBeHidden();
  const sidebar = main.locator("[data-booking-summary-desktop]");
  await expect(sidebar).toBeVisible();
  await expect(sidebar).toContainText(l.summary);
  const card = main.locator("[data-booking-step-card]");
  const cardBox = await card.boundingBox();
  const sidebarBox = await sidebar.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(sidebarBox).not.toBeNull();
  expect(sidebarBox!.x).toBeGreaterThan(cardBox!.x);
  expect(cardBox!.width).toBeGreaterThan(sidebarBox!.width);

  const arLabels = ar.deferred.booking.journey;
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ar/booking");
  const arMain = page.locator("main");
  await expect(arMain.getByRole("heading", { level: 1 })).toHaveText(
    ar.deferred.booking.title,
  );
  await expect(arMain.locator("[data-booking-stepper-desktop]")).toBeHidden();
  const mobileStepper = arMain.locator("[data-booking-stepper-mobile]");
  await expect(mobileStepper).toBeVisible();
  await expect(
    mobileStepper.locator("[data-booking-step-progress]"),
  ).toHaveText(
    `${arLabels.stepOf.replace("{current}", "1").replace("{total}", "7")} — ${arLabels.trip}`,
  );
  await expect(mobileStepper.getByRole("progressbar")).toBeVisible();
  await expect(arMain.locator("[data-booking-summary-desktop]")).toBeHidden();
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

  await arMain.locator("#trip-pickup").fill("Airport");
  await arMain.locator("#trip-destination").fill("Hotel");
  await arMain
    .getByRole("button", { name: arLabels.onDemand, exact: true })
    .first()
    .click();
  await arMain
    .getByRole("button", { name: arLabels.next, exact: true })
    .first()
    .click();
  await expect(
    arMain.getByRole("heading", { name: arLabels.vehicle }),
  ).toBeFocused();
  await expect(arMain.locator("[data-booking-step-progress]")).toHaveText(
    `${arLabels.stepOf.replace("{current}", "2").replace("{total}", "7")} — ${arLabels.vehicle}`,
  );
  await expect(arMain.locator("[data-booking-summary-toggle]")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("review quick edit links, guest gateway skip and guest sign-in switch", async ({
  page,
}) => {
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
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();
  await expect(main.getByRole("heading", { name: l.gateway })).toBeFocused();
  await button(l.guest).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await main.locator("#name").fill("Omar Hassan");
  await main.locator("#phone").fill("+201001234567");
  await main.locator("#email").fill("omar@example.com");
  await button(l.check).click();
  await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
  await expect(main.getByText(l.revalidationReadyTitle)).toBeVisible();

  // Quick edit trip preserves values; advancing from vehicle skips the gateway for guests.
  await main
    .getByRole("button", { name: `${l.edit} ${l.trip}`, exact: true })
    .click();
  await expect(main.getByRole("heading", { name: l.trip })).toBeFocused();
  await expect(main.locator("#trip-pickup")).toHaveValue("Airport");
  await button(l.next).click();
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await button(l.check).click();
  await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
  await expect(main.getByText(l.revalidationReadyTitle)).toBeVisible();

  // Quick edit vehicle keeps guest access.
  await main
    .getByRole("button", { name: `${l.edit} ${l.vehicle}`, exact: true })
    .click();
  await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
  await button(l.selectClass).click();
  await button(l.continueNextMilestone).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.getByText(l.guestCheckoutActive)).toBeVisible();
  await button(l.check).click();
  await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
  await expect(main.getByText(l.revalidationReadyTitle)).toBeVisible();

  // Quick edit passenger details then switch from guest to simulated Google sign-in.
  await main
    .getByRole("button", { name: `${l.edit} ${l.details}`, exact: true })
    .click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await button(l.switchToSignIn).click();
  await expect(main.getByRole("heading", { name: l.gateway })).toBeFocused();
  await button(l.back).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.getByText(l.guestCheckoutActive)).toBeVisible();
  await button(l.switchToSignIn).click();
  await expect(main.getByRole("heading", { name: l.gateway })).toBeFocused();
  await button(en.auth.google).click();
  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.locator("#email")).toHaveValue("omar@example.com");
});
