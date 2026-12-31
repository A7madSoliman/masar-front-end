import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAccountApiMock } from "./helpers/account-mock";
import { installAuthApiMock } from "./helpers/auth-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

const fullName = "Nadia Mansour";
const email = "private-signup@example.com";
const phone = "1009876543";
const francePhone = "612345678";
const password = "SignupDemo123";

async function fillForm(page: Page, address = email, phoneValue = phone) {
  await page.locator("#fullName").fill(fullName);
  await page.locator("#email").fill(address);
  await page.locator("#phone").fill(phoneValue);
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill(password);
}

async function checkWidth(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

for (const [locale, labels] of Object.entries({ en: en.auth, ar: ar.auth })) {
  test(`email signup and OTP verification complete via BE-002 API in ${locale}`, async ({
    page,
  }) => {
    await installAuthApiMock(page);
    await installAccountApiMock(page);
    if (locale === "ar") {
      await page.setViewportSize({ width: 375, height: 812 });
    }
    await page.goto("/" + locale + "/signup");
    const main = page.getByRole("main");
    const heading = main.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(labels.welcome);
    await expect(heading).toContainText(labels.welcomeLead);
    await expect(heading).not.toContainText(
      locale === "ar" ? "تسجيل الدخول" : "Sign in",
    );

    const country = main.getByRole("combobox", { name: labels.country });
    await expect(country).toHaveValue("+20");
    await country.selectOption("+33");
    await checkWidth(page);

    await fillForm(page, email, francePhone);
    await main
      .getByRole("button", { name: labels.create, exact: true })
      .click();

    const modal = page.getByRole("dialog", { name: labels.verificationTitle });
    await expect(modal).toBeVisible();
    await expect(modal.getByText(labels.brand, { exact: true })).toBeVisible();
    await expect(modal.locator("#otp-1")).toBeFocused();
    await checkWidth(page);
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );

    await page.keyboard.type("123456");
    await modal.getByRole("button", { name: labels.verify }).click();
    await expect(modal).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
    await expect(page.locator("[data-account-shell]")).toBeVisible();
    await checkWidth(page);

    const stored = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage]),
    );
    for (const value of [fullName, email, francePhone, password, "123456"]) {
      expect(stored).not.toContain(value);
    }
  });
}

test("Arabic signup labels keep >= 8px clearance above active error borders and focus rings", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/ar/signup");
  await page.evaluate(() => document.fonts.ready);

  await page.getByRole("button", { name: ar.auth.create, exact: true }).click();

  const fullNameInput = page.locator("#fullName");
  await expect(fullNameInput).toHaveAttribute("aria-invalid", "true");
  await expect(fullNameInput).toBeFocused();

  for (const fieldId of [
    "fullName",
    "email",
    "phone",
    "password",
    "confirmPassword",
  ]) {
    const gap = await page.evaluate((id) => {
      const label = document.querySelector(`label[for="${id}"]`);
      const input = document.getElementById(id);
      if (!label || !input) return -1;
      const labelRect = label.getBoundingClientRect();
      const inputRect = input.getBoundingClientRect();
      return Math.round(inputRect.top - labelRect.bottom);
    }, fieldId);
    expect(gap, `Clearance for #${fieldId}`).toBeGreaterThanOrEqual(8);
  }
});

test("signup card fits above the fold at 1440x900 across all locales", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [locale, labels] of Object.entries({
    ar: ar.auth,
    en: en.auth,
    fr: fr.auth,
  })) {
    await page.goto(`/${locale}/signup`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      labels.welcome,
    );
    const box = await page.locator("[data-auth-card]").boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);
  }
});

test("409 duplicate email surfaces localized alert and Escape returns to editable form", async ({
  page,
}) => {
  await installAuthApiMock(page);
  const labels = en.auth;
  await page.goto("/en/signup");
  await fillForm(page, "error@example.com");
  const submit = page.getByRole("button", { name: labels.create, exact: true });
  await submit.click();
  await expect(page.getByText(labels.errors.emailExists)).toBeVisible();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeHidden();

  await page.locator("#email").fill(email);
  await submit.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("#email")).toBeEditable();
  await expect(page.locator("#email")).toBeFocused();
  await expect(page.locator("#email")).toHaveValue(email);
});

test("French Google signup surfaces 501 unavailable notice gracefully", async ({
  page,
}) => {
  await installMockGoogleGsi(page, { buttonLabel: fr.auth.google });
  await installAuthApiMock(page);
  await page.goto("/fr/signup");
  const control = page.locator("[data-google-signin-mode]");
  const mode = await control.getAttribute("data-google-signin-mode");
  if (mode === "gis") {
    await expect(control).toHaveAttribute("data-google-signin-status", "ready");
    await page.locator("[data-google-gsi-mock-button]").click();
  } else {
    await page.getByRole("button", { name: fr.auth.google }).click();
  }
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    fr.auth.errors.googleNotConfigured,
  );
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("existing customers reach the localized login page", async ({ page }) => {
  await installAuthApiMock(page);
  await page.goto("/en/signup");
  await page
    .getByRole("main")
    .getByRole("link", { name: en.auth.loginLink })
    .click();
  await expect(page).toHaveURL(/\/en\/login$/);
});

test("OTP resend surfaces localized 503 EMAIL_DELIVERY_UNAVAILABLE retry alert", async ({
  page,
}) => {
  const authMock = await installAuthApiMock(page, {
    resendEmailUnavailable: true,
  });
  const labels = en.auth;
  await page.goto("/en/signup");
  await fillForm(page);
  await page.getByRole("button", { name: labels.create, exact: true }).click();

  const modal = page.getByRole("dialog", { name: labels.verificationTitle });
  await expect(modal).toBeVisible();
  await expect(modal.locator("#otp-1")).toBeFocused();

  // Trigger OTP lockout so early resend unlocks immediately
  await page.keyboard.type("999999");
  await modal.getByRole("button", { name: labels.verify }).click();
  await expect(modal.getByRole("alert")).toContainText(labels.errors.otpLocked);

  const resend = modal.getByRole("button", { name: labels.resend });
  await expect(resend).toBeEnabled();
  await resend.click();
  await expect(modal.getByRole("alert")).toContainText(
    labels.errors.emailDeliveryUnavailable,
  );
  await expect(resend).toBeEnabled();

  // Recovery when SMTP becomes available again
  authMock.setResendEmailUnavailable(false);
  await resend.click();
  await expect(modal.locator("[data-otp-feedback]")).toContainText(
    labels.resent,
  );
});
