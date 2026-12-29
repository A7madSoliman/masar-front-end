import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAuthApiMock } from "./helpers/auth-mock";
import { installInquiryApiMock } from "./helpers/inquiry-mock";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;

test.describe("Contact page live inquiries (FE-INT-05)", () => {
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

  test.describe("no-JavaScript privacy guard", () => {
    test.use({ javaScriptEnabled: false });

    test("cannot submit inquiry details without JavaScript", async ({
      page,
    }) => {
      await page.goto("/en/contact?topic=corporate");
      const form = page.locator("main form");
      await expect(form).toContainText(en.contact.requiresJavaScript);
      await expect(form.getByRole("button")).toBeDisabled();
      await expect(form.locator("[name]")).toHaveCount(0);
      await form.getByLabel(en.contact.fields.nameLabel).fill("Private Draft");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/contact\?topic=corporate$/);
    });
  });

  for (const locale of LOCALES) {
    test(`validates code points, guards duplicate submits, submits live corporate inquiry, and resets cleanly in ${locale}`, async ({
      page,
    }) => {
      const { contact } = MESSAGES[locale];
      await installAuthApiMock(page);
      const inquiryMock = await installInquiryApiMock(page);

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

      // Invalid submission preserves PR #44 / #45 polish and focuses first invalid field
      const submitButton = main.getByRole("button", { name: contact.submit });
      const heroAction = main.getByRole("link", { name: contact.heroCta });
      for (const action of [heroAction, submitButton]) {
        await expect(action).toHaveCSS("color", "rgb(0, 0, 0)");
        await expect(action).toHaveClass(/primary-cta/);
      }
      await heroAction.click();
      await expect(page).toHaveURL(/contact\?topic=corporate#inquiry-form$/);
      await submitButton.click();

      const nameInput = main.getByLabel(contact.fields.nameLabel);
      const emailInput = main.getByLabel(contact.fields.emailLabel);
      const countrySelect = main.getByRole("combobox", {
        name: contact.fields.countryCode,
      });
      const phoneInput = main.getByLabel(contact.fields.phoneLabel);
      const messageInput = main.getByLabel(contact.fields.messageLabel);

      await expect(nameInput).toHaveAttribute("aria-invalid", "true");
      await expect(nameInput).toBeFocused();
      await expect(page.locator("#contact-phone")).toHaveAttribute(
        "placeholder",
        contact.fields.phonePlaceholder,
      );
      await expect(page.locator("#contact-phone-country")).toHaveCSS(
        "color-scheme",
        "light",
      );
      await expect(page.locator("#contact-phone-hint")).toHaveCount(0);
      await expect(page.locator("#contact-phone-error")).toBeVisible();
      await expect(page.locator("#contact-message")).toHaveCSS(
        "resize",
        "none",
      );
      expect(inquiryMock.getRecordedRequests()).toHaveLength(0);

      // 5 emojis = 10 UTF-16 units, 5 Unicode code points -> rejected
      await nameInput.fill("Salma Mansour");
      await emailInput.fill("salma@masar.test");
      await countrySelect.selectOption("+33");
      await phoneInput.fill(locale === "ar" ? "٦١٢ ٣٤٥ ٦٧٨" : "612345678");
      await messageInput.fill("😀".repeat(5));
      await submitButton.click();
      await expect(
        main.getByText(contact.validation.messageRequired),
      ).toBeVisible();
      expect(inquiryMock.getRecordedRequests()).toHaveLength(0);

      // > 2000 code points -> rejected with localized messageTooLong
      await messageInput.fill("a".repeat(2001));
      await submitButton.click();
      await expect(
        main.getByText(contact.validation.messageTooLong),
      ).toBeVisible();
      expect(inquiryMock.getRecordedRequests()).toHaveLength(0);

      // Valid submission with 10 emoji code points -> hold in-flight to verify submitting state & duplicate guard
      await messageInput.fill("😀".repeat(10));
      const releaseRequest = inquiryMock.holdNextRequest();
      await submitButton.click();

      const busyButton = main.getByRole("button", {
        name: contact.submitting,
      });
      await expect(busyButton).toBeDisabled();
      await main
        .locator("form")
        .evaluate((form: HTMLFormElement) => form.requestSubmit());
      expect(inquiryMock.getRecordedRequests()).toHaveLength(1);

      releaseRequest();

      const confirmation = main.locator("[data-contact-confirmation]");
      await expect(confirmation).toBeVisible();
      const confirmHeading = confirmation.getByRole("heading", {
        level: 3,
        name: contact.confirmation.title,
      });
      await expect(confirmHeading).toBeFocused();
      const referenceEl = confirmation.locator("[data-inquiry-reference]");
      await expect(referenceEl).toHaveText("INQ-20261229-0001");
      await expect(referenceEl).toHaveAttribute("dir", "ltr");

      const returnHome = confirmation.getByRole("link", {
        name: contact.confirmation.returnHome,
      });
      await expect(returnHome).toHaveAttribute("href", `/${locale}`);

      expect(inquiryMock.getRecordedRequests()[0]?.body).toEqual({
        topic: "corporate",
        locale,
        fullName: "Salma Mansour",
        email: "salma@masar.test",
        phone: "+33612345678",
        countryCode: "+33",
        message: "😀".repeat(10),
      });

      // Zero PII or reference persisted in Web Storage or URL
      const stored = await page.evaluate(() =>
        JSON.stringify([localStorage, sessionStorage, location.href]),
      );
      for (const secret of [
        "Salma Mansour",
        "salma@masar.test",
        "+33612345678",
        "INQ-20261229-0001",
      ]) {
        expect(stored).not.toContain(secret);
      }

      // "Send another message" resets cleanly to empty form and focuses name input
      await confirmation
        .getByRole("button", { name: contact.confirmation.sendAnother })
        .click();
      await expect(nameInput).toBeFocused();
      await expect(nameInput).toHaveValue("");
      await expect(emailInput).toHaveValue("");
      await expect(phoneInput).toHaveValue("");
      await expect(messageInput).toHaveValue("");
    });
  }

  test("handles 400 validation, 429 rate-limit, 503 reference-exhausted, and network failures cleanly", async ({
    page,
  }) => {
    await installAuthApiMock(page);
    const inquiryMock = await installInquiryApiMock(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en/contact");

    const main = page.getByRole("main");
    await expect(main.getByRole("status")).toHaveCount(0);

    await main.getByLabel(en.contact.fields.nameLabel).fill("Omar Hassan");
    await main.getByLabel(en.contact.fields.emailLabel).fill("omar@masar.test");
    await main.getByLabel(en.contact.fields.phoneLabel).fill("01001234567");
    await main
      .getByLabel(en.contact.fields.messageLabel)
      .fill("Point-to-point executive chauffeur request in Cairo.");

    const submit = main.getByRole("button", { name: en.contact.submit });

    // 400 VALIDATION_ERROR maps to message field
    inquiryMock.setNextOutcome({
      kind: "validationError",
      fields: { message: ["Message contains unsupported control characters"] },
      message: "Raw backend error should stay hidden",
    });
    await submit.click();
    await expect(
      main.getByText(en.contact.validation.messageInvalid),
    ).toBeVisible();
    await expect(main).not.toContainText(
      "Raw backend error should stay hidden",
    );

    // 429 RATE_LIMIT_EXCEEDED
    inquiryMock.setNextOutcome({ kind: "rateLimited" });
    await submit.click();
    await expect(main.locator("[data-contact-form-error]")).toContainText(
      en.contact.errors.rateLimited,
    );

    // 503 INQUIRY_REFERENCE_EXHAUSTED
    inquiryMock.setNextOutcome({ kind: "referenceExhausted" });
    await submit.click();
    await expect(main.locator("[data-contact-form-error]")).toContainText(
      en.contact.errors.serviceUnavailable,
    );

    // Network failure
    inquiryMock.setNextOutcome({ kind: "networkError" });
    await submit.click();
    await expect(main.locator("[data-contact-form-error]")).toContainText(
      en.contact.errors.networkError,
    );

    // Recovery -> 201 Created with topic: "general"
    await submit.click();
    await expect(
      main.locator("[data-contact-confirmation] [data-inquiry-reference]"),
    ).toHaveText("INQ-20261229-0001");
    expect(inquiryMock.getRecordedRequests().at(-1)?.body.topic).toBe(
      "general",
    );
  });

  test("maintains responsive layout and confirmation fit on desktop and mobile viewports in Arabic RTL", async ({
    page,
  }) => {
    await installAuthApiMock(page);
    await installInquiryApiMock(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/ar/contact");

    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByLabel(ar.contact.fields.nameLabel).fill("أحمد منصور");
    await page
      .getByLabel(ar.contact.fields.emailLabel)
      .fill("ahmad@masar.test");
    await page.getByLabel(ar.contact.fields.phoneLabel).fill("٠١٠٠ ١٢٣ ٤٥٦٧");
    await page
      .getByLabel(ar.contact.fields.messageLabel)
      .fill("استفسار عن خدمة توصيل تنفيذية من المطار.");
    await page.getByRole("button", { name: ar.contact.submit }).click();

    const confirmation = page.locator("[data-contact-confirmation]");
    await expect(confirmation).toBeVisible();
    await expect(confirmation).toContainText("INQ-20261229-0001");

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const box = await confirmation.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  });
});
