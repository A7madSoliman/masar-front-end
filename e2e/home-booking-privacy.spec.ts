import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

test.describe("Homepage HeroBookingBar privacy hardening", () => {
  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    for (const locale of LOCALES) {
      test(`prevents booking-field serialization and native GET submission in ${locale}`, async ({
        page,
      }) => {
        const { bookingBar } = MESSAGES[locale].home;
        await page.goto(`/${locale}`);

        const hero = page.locator("[data-home-hero]");
        const form = hero.locator("form");

        await expect(hero).toContainText(bookingBar.requiresJavaScript);
        await expect(form).toHaveAttribute("method", "dialog");
        await expect(form).toHaveAttribute("novalidate", "");
        await expect(form.locator("[name]")).toHaveCount(0);
        await expect(
          form.getByRole("button", { name: bookingBar.submit }),
        ).toBeDisabled();

        const pickupInput = form.getByLabel(bookingBar.pickupLabel);
        const destinationInput = form.getByLabel(bookingBar.destinationLabel);
        await pickupInput.fill("Private Villa 18");
        await destinationInput.fill("Executive Office Tower");

        const requestsAfterFill: string[] = [];
        const onRequest = (req: { url: () => string }) => {
          requestsAfterFill.push(req.url());
        };
        page.on("request", onRequest);
        await destinationInput.press("Enter");
        // Allow any unintended native navigation request to fire if method="dialog" were missing.
        await page.waitForTimeout(150);
        page.off("request", onRequest);

        expect(requestsAfterFill).toEqual([]);
        await expect(page).toHaveURL(new RegExp(`/${locale}$`));
        expect(new URL(page.url()).search).toBe("");
      });
    }
  });

  for (const locale of LOCALES) {
    test(`preserves localized /booking navigation without leaking values across both modes in ${locale}`, async ({
      page,
    }) => {
      const { bookingBar } = MESSAGES[locale].home;
      const sensitiveEntries = [
        "Private Airport VIP",
        "Confidential Summit Venue",
        "Button Click Pickup",
        "Maadi Residence",
        "6 hours",
        "Secret Location",
      ];
      const leakedRequests: string[] = [];
      page.on("request", (req) => {
        const payload = `${req.url()} ${req.postData() ?? ""}`;
        for (const entry of sensitiveEntries) {
          if (
            payload.includes(entry) ||
            payload.includes(encodeURIComponent(entry))
          ) {
            leakedRequests.push(payload);
          }
        }
      });

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/${locale}`);

      const hero = page.locator("[data-home-hero]");
      const form = hero.locator("form");

      await expect(hero).not.toContainText(bookingBar.requiresJavaScript);
      await expect(form).toHaveAttribute("method", "dialog");
      await expect(form.locator("[name]")).toHaveCount(0);

      // Point-to-Point mode: keyboard Enter submission
      await form.getByLabel(bookingBar.pickupLabel).fill("Private Airport VIP");
      const destinationInput = form.getByLabel(bookingBar.destinationLabel);
      await destinationInput.fill("Confidential Summit Venue");
      await destinationInput.press("Enter");

      await expect(page).toHaveURL(new RegExp(`/${locale}/booking$`));
      expect(new URL(page.url()).search).toBe("");

      // Point-to-Point mode: submit button activation
      await page.goto(`/${locale}`);
      await form.getByLabel(bookingBar.pickupLabel).fill("Button Click Pickup");
      await form.getByRole("button", { name: bookingBar.submit }).click();

      await expect(page).toHaveURL(new RegExp(`/${locale}/booking$`));
      expect(new URL(page.url()).search).toBe("");

      // Return home and test Hourly mode + programmatic requestSubmit
      await page.goto(`/${locale}`);
      await hero.getByRole("button", { name: bookingBar.hourly }).click();
      await expect(form.locator("[name]")).toHaveCount(0);

      await form.getByLabel(bookingBar.pickupLabel).fill("Maadi Residence");
      await form.getByLabel(bookingBar.hoursLabel).fill("6 hours");
      await form.getByLabel(bookingBar.dateLabel).fill("2026-12-25");
      await form.getByLabel(bookingBar.timeLabel).fill("14:30");

      // Programmatic requestSubmit triggers React onSubmit safely without query params
      await form.evaluate((el: HTMLFormElement) => {
        el.requestSubmit();
      });

      await expect(page).toHaveURL(new RegExp(`/${locale}/booking$`));
      expect(new URL(page.url()).search).toBe("");

      // Programmatic native form.submit() does not serialize fields or trigger a navigation request
      await page.goto(`/${locale}`);
      await form.getByLabel(bookingBar.pickupLabel).fill("Secret Location");
      const navigationRequestsOnNativeSubmit: string[] = [];
      const onNativeSubmitRequest = (req: {
        isNavigationRequest: () => boolean;
        url: () => string;
      }) => {
        if (req.isNavigationRequest()) {
          navigationRequestsOnNativeSubmit.push(req.url());
        }
      };
      page.on("request", onNativeSubmitRequest);
      await form.evaluate((el: HTMLFormElement) => {
        el.submit();
      });
      await page.waitForTimeout(150);
      page.off("request", onNativeSubmitRequest);

      expect(navigationRequestsOnNativeSubmit).toEqual([]);
      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
      expect(new URL(page.url()).search).toBe("");
      expect(leakedRequests).toEqual([]);
    });
  }
});
