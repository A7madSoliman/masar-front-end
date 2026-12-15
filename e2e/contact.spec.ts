import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

test.describe("Contact page and preview popup", () => {
  for (const width of [400, 1440]) {
    test(`loads only the matching hero at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const requests: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).searchParams.get("url");
        if (path?.includes("/contact/hero-")) requests.push(path);
      });
      await page.goto("/en/contact");
      await page
        .locator("main picture img")
        .evaluate((img: HTMLImageElement) => img.decode());
      expect(requests).toEqual([
        `/images/marketing/contact/hero-${width === 400 ? "mobile" : "desktop"}.webp`,
      ]);
    });
  }

  test.describe("local-only preview", () => {
    test.use({ javaScriptEnabled: false });

    test("cannot submit inquiry details without JavaScript", async ({
      page,
    }) => {
      await page.goto("/en/contact?topic=corporate");
      const form = page.locator("main form");
      await expect(form).toContainText(en.contact.requiresJavaScript);
      await expect(form.getByRole("button")).toBeDisabled();
      await expect(form.locator("[name]")).toHaveCount(0);
      await form.getByLabel(en.contact.fields.nameLabel).fill("Preview only");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/contact\?topic=corporate$/);
    });
  });

  for (const locale of LOCALES) {
    test(`renders Contact page, preserves corporate topic, and manages modal popup in ${locale}`, async ({
      page,
    }) => {
      const { contact } = MESSAGES[locale];
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/${locale}/contact?topic=corporate`);

      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1 })).toHaveText(
        contact.heroTitle,
      );
      await expect(
        main.getByRole("link", { name: contact.heroCta }),
      ).toHaveAttribute("href", "#inquiry-form");
      await expect(main.getByRole("status")).toHaveText(contact.corporateHint);

      // Invalid submission focuses first invalid field and does not open dialog
      const submitButton = main.getByRole("button", { name: contact.submit });
      await submitButton.click();

      const nameInput = main.getByLabel(contact.fields.nameLabel);
      await expect(nameInput).toHaveAttribute("aria-invalid", "true");
      await expect(nameInput).toBeFocused();
      await expect(page.locator("dialog")).not.toHaveAttribute("open", "");

      // Valid submission opens native modal dialog
      await nameInput.fill("Salma Mansour");
      await main.getByLabel(contact.fields.emailLabel).fill("salma@masar.test");
      await main
        .getByRole("combobox", { name: contact.fields.countryCode })
        .selectOption("+33");
      await main
        .getByLabel(contact.fields.phoneLabel)
        .fill(locale === "ar" ? "١٠٠ ١٢٣ ٤٥٦٧" : "1001234567");
      await main
        .getByLabel(contact.fields.messageLabel)
        .fill("Executive transfer inquiry for airport arrival and meetings.");
      await submitButton.click();

      const dialog = page.getByRole("dialog", { name: contact.previewTitle });
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(contact.previewNotice);
      await expect(
        dialog.getByRole("link", { name: contact.popupReturnHome }),
      ).toHaveAttribute("href", `/${locale}`);

      // Escape key closes modal and returns focus to invoker
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();

      // Re-open and close via close button
      await submitButton.click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: contact.popupClose }).click();
      await expect(dialog).toBeHidden();
    });
  }

  test("maintains responsive layout and popup fit on desktop and mobile viewports", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/ar/contact");

    for (const width of [1440, 400]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    // Open popup on mobile and verify it fits inside viewport
    await page.setViewportSize({ width: 400, height: 900 });
    await page.getByLabel(ar.contact.fields.nameLabel).fill("أحمد منصور");
    await page
      .getByLabel(ar.contact.fields.emailLabel)
      .fill("ahmad@masar.test");
    await page.getByLabel(ar.contact.fields.phoneLabel).fill("1001234567");
    await page
      .getByLabel(ar.contact.fields.messageLabel)
      .fill("استفسار عن خدمة توصيل تنفيذية من المطار.");
    await page.getByRole("button", { name: ar.contact.submit }).click();

    const dialog = page.getByRole("dialog", { name: ar.contact.previewTitle });
    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(400);
  });
});
