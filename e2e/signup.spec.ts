import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const email = "private-signup@example.com";
const phone = "1009876543";
const password = "signup-demo-only";
async function fillForm(page: Page, address = email) {
  await page.locator("#email").fill(address);
  await page.locator("#phone").fill(phone);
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
  test(`email signup verifies privately in ${locale}`, async ({ page }) => {
    if (locale === "ar")
      await page.setViewportSize({ width: 375, height: 812 });
    const leaks: string[] = [];
    page.on("request", (request) => {
      const content = request.url() + " " + (request.postData() ?? "");
      if (
        [email, encodeURIComponent(email), phone, password].some((value) =>
          content.includes(value),
        )
      )
        leaks.push(request.method());
    });
    await page.goto("/" + locale + "/signup");
    const main = page.getByRole("main");
    const heading = main.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(labels.welcome);
    await expect(heading).toContainText(labels.welcomeLead);
    await expect(main.locator("#phone")).toHaveAttribute(
      "placeholder",
      labels.phonePlaceholder,
    );
    await expect(main.locator("#password")).toHaveAttribute(
      "placeholder",
      labels.passwordPlaceholder,
    );
    const country = main.getByRole("combobox", { name: labels.country });
    await expect(country).toBeVisible();
    await expect(country).toHaveValue("+20");
    await country.selectOption("+33");
    await checkWidth(page);
    await fillForm(page);
    const submit = main.getByRole("button", {
      name: labels.create,
      exact: true,
    });
    await submit.click();
    const modal = page.getByRole("dialog", { name: labels.verificationTitle });
    await expect(modal).toBeVisible();
    await expect(modal.getByText(labels.brand, { exact: true })).toBeVisible();
    await expect(modal.getByText(labels.subtitle)).toBeVisible();
    await expect(modal.locator("#otp-1")).toBeFocused();
    await checkWidth(page);
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await page.keyboard.type("123456");
    await modal.getByRole("button", { name: labels.verify }).click();
    await expect(modal).toBeHidden();
    await expect(main.getByText(labels.success, { exact: true })).toBeVisible();
    await expect(
      main.getByRole("link", { name: labels.booking }),
    ).toHaveAttribute("href", "/" + locale + "/booking");
    await expect(main.getByRole("link", { name: labels.home })).toHaveAttribute(
      "href",
      new RegExp("/" + locale + "/?$"),
    );
    await checkWidth(page);
    await expect(page).toHaveURL(new RegExp("/" + locale + "/signup$"));
    expect(leaks).toEqual([]);
    const stored = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage]),
    );
    for (const value of [
      email,
      encodeURIComponent(email),
      phone,
      password,
      "123456",
    ])
      expect(stored).not.toContain(value);
  });
}

test("signup card fits above the fold at 1440x900 across all locales", async ({
  page,
}) => {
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

test("failed signup can be retried and Escape returns to the editable form", async ({
  page,
}) => {
  const labels = en.auth;
  await page.goto("/en/signup");
  await fillForm(page, "error@example.com");
  const submit = page.getByRole("button", { name: labels.create, exact: true });
  await submit.click();
  await expect(page.getByText(labels.failed)).toBeVisible();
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

test("French Google simulation skips verification", async ({ page }) => {
  await page.goto("/fr/signup");
  await page.getByRole("button", { name: fr.auth.google }).click();
  await expect(page.getByText(fr.auth.success, { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("existing customers reach the localized login page", async ({ page }) => {
  await page.goto("/en/signup");
  await page
    .getByRole("main")
    .getByRole("link", { name: en.auth.loginLink })
    .click();
  await expect(page).toHaveURL(/\/en\/login$/);
});
