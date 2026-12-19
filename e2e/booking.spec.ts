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
    await expect(page.locator("dl")).toContainText("PrivateTrip");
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
    await expect(page.locator("dl")).toContainText(
      labels.classes["executive-sedan"],
    );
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
        await expect(main.locator("#otp")).toBeFocused();
        await capture("otp");
        await page
          .context()
          .grantPermissions(["clipboard-read", "clipboard-write"]);
        await page.evaluate(() => navigator.clipboard.writeText("123456"));
        await page.keyboard.press("Control+v");
        await page.keyboard.press("Enter");
      } else await button(locale === "ar" ? l.guest : l.google).click();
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
      await expect(main.locator("dl")).not.toContainText("PrivateExample");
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
      await expect(main.locator("dl")).toContainText(l.quotedAmount);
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
        ? { width: 390, height: 844 }
        : { width: 1280, height: 900 },
    );
    await page.goto(`/${locale}/booking`);
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await main.locator("#trip-pickup").fill(pickup);
    await main.locator("#trip-destination").fill("Hotel");
    await button(l.onDemand).click();
    await button(l.next).click();
    await expect(main.getByRole("heading", { name: l.vehicle })).toBeFocused();
    await button(l.selectClass).click();
    await button(l.continueNextMilestone).click();
    await expect(main.getByRole("heading", { name: l.gateway })).toBeFocused();

    if (locale === "en") {
      await button(l.google).click();
      await expect(main.locator("#name")).toBeVisible();
      await expect(main.locator("#email")).toHaveValue("demo@example.com");
    } else {
      await button(l.guest).click();
      await expect(main.locator("#name")).toBeVisible();
    }
    await main.locator("#name").fill(contactName);
    await main.locator("#phone").fill(contactPhone);
    await main.locator("#email").fill(contactEmail);
    await expect(main.locator("dl")).not.toContainText(contactName);
    await button(l.check).click();
    await expect(main.getByRole("heading", { name: l.review })).toBeFocused();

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
    await expect(main.getByText(l.simulationCheckoutNotice)).toBeVisible();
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

    // Verified receipt renders from the frozen confirmation snapshot.
    await expect(main.getByText(l.confirmationNoticeTitle)).toBeVisible();
    await expect(
      main.getByText(l.simulationBadge, { exact: true }),
    ).toBeVisible();
    await expect(main.getByText(l.paid, { exact: true })).toBeVisible();
    await expect(main.getByRole("button", { name: l.back })).toHaveCount(0);
    const referenceLocator = main
      .locator('p[dir="ltr"]')
      .filter({ hasText: /^MSR-/ });
    await expect(referenceLocator).toHaveCount(1);
    const reference = (await referenceLocator.textContent())?.trim() ?? "";
    expect(reference).toMatch(/^MSR-[A-Z0-9-]+$/);
    await expect(referenceLocator).toHaveAttribute("dir", "ltr");
    const receipt = main.locator("dl");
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
