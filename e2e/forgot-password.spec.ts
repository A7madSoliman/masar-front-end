import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const email = "private-recovery@example.com";
const newPassword = "recovery-demo-only";

async function checkWidth(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

for (const [locale, labels] of Object.entries({
  en: en.auth,
  fr: fr.auth,
  ar: ar.auth,
})) {
  test(`4-step password recovery completes privately and returns to login in ${locale}`, async ({
    page,
  }) => {
    if (locale === "ar") {
      await page.setViewportSize({ width: 375, height: 812 });
    }
    const leaks: string[] = [];
    page.on("request", (request) => {
      const content = request.url() + " " + (request.postData() ?? "");
      if (
        [email, encodeURIComponent(email), newPassword, "123456"].some(
          (value) => content.includes(value),
        )
      ) {
        leaks.push(request.method());
      }
    });

    await page.goto("/" + locale + "/forgot-password");
    const main = page.getByRole("main");

    // Step 1 — Email request
    await expect(main.getByRole("heading", { level: 1 })).toContainText(
      labels.recovery.title,
    );
    await expect(main.getByText(labels.recovery.subtitle)).toBeVisible();
    await expect(main.locator("#email")).toHaveAttribute(
      "placeholder",
      labels.emailPlaceholder,
    );
    await expect(main.locator("#email")).toHaveAttribute(
      "autocomplete",
      "email",
    );
    await checkWidth(page);

    await main.locator("#email").fill(email);
    await main
      .getByRole("button", { name: labels.recovery.sendCode, exact: true })
      .click();

    // Step 2 — Inline OTP verification
    await expect(main.getByRole("heading", { level: 1 })).toContainText(
      labels.verificationTitle,
    );
    await expect(main.getByText(labels.subtitle)).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(main.locator("#otp-1")).toBeFocused();
    await checkWidth(page);

    await page.keyboard.type("123456");
    await main
      .getByRole("button", { name: labels.verify, exact: true })
      .click();

    // Step 3 — New password
    await expect(main.getByRole("heading", { level: 1 })).toContainText(
      labels.recovery.resetTitle,
    );
    await expect(main.getByText(labels.recovery.resetSubtitle)).toBeVisible();
    await expect(main.locator("#password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    await expect(main.locator("#confirmPassword")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    await checkWidth(page);

    await main.locator("#password").fill(newPassword);
    await main.locator("#confirmPassword").fill(newPassword);
    await main
      .getByRole("button", { name: labels.verify, exact: true })
      .click();

    // Step 4 — Password reset success
    await expect(main.getByRole("heading", { level: 1 })).toContainText(
      labels.recovery.successTitle,
    );
    await expect(main.locator("[data-auth-logo]")).toHaveCount(0);
    await expect(main.locator('svg[aria-hidden="true"]')).toBeVisible();
    await checkWidth(page);

    const urlBeforeNav = new URL(page.url());
    expect(urlBeforeNav.pathname).toBe("/" + locale + "/forgot-password");
    expect(urlBeforeNav.search).toBe("");

    const loginLink = main.getByRole("link", {
      name: labels.recovery.backToLogin,
    });
    await expect(loginLink).toHaveAttribute("href", "/" + locale + "/login");
    await loginLink.click();
    await expect(page).toHaveURL(new RegExp("/" + locale + "/login$"));

    expect(leaks).toEqual([]);
    const stored = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage]),
    );
    for (const value of [
      email,
      encodeURIComponent(email),
      newPassword,
      "123456",
    ]) {
      expect(stored).not.toContain(value);
    }
  });
}

async function expectCardAboveFold(page: Page, height: number) {
  const box = await page.locator("[data-auth-card]").boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height);
}

for (const [width, height] of [
  [1366, 768],
  [1440, 900],
] as const) {
  for (const [locale, labels] of Object.entries({
    ar: ar.auth,
    en: en.auth,
    fr: fr.auth,
  })) {
    test(`all recovery steps fit above the fold at ${width}x${height} in ${locale}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/${locale}/forgot-password`);
      const main = page.getByRole("main");

      await expect(main.getByRole("heading", { level: 1 })).toContainText(
        labels.recovery.title,
      );
      await expectCardAboveFold(page, height);

      await main.locator("#email").fill(email);
      await main
        .getByRole("button", { name: labels.recovery.sendCode, exact: true })
        .click();
      await expect(main.getByRole("heading", { level: 1 })).toContainText(
        labels.verificationTitle,
      );
      await expectCardAboveFold(page, height);

      await page.keyboard.type("123456");
      await main
        .getByRole("button", { name: labels.verify, exact: true })
        .click();
      await expect(main.getByRole("heading", { level: 1 })).toContainText(
        labels.recovery.resetTitle,
      );
      await expectCardAboveFold(page, height);

      await main.locator("#password").fill(newPassword);
      await main.locator("#confirmPassword").fill(newPassword);
      await main
        .getByRole("button", { name: labels.verify, exact: true })
        .click();
      await expect(main.getByRole("heading", { level: 1 })).toContainText(
        labels.recovery.successTitle,
      );
      await expectCardAboveFold(page, height);
      await checkWidth(page);
    });
  }
}

test("error@example.com shows inline failure feedback and retries cleanly", async ({
  page,
}) => {
  const labels = en.auth;
  await page.goto("/en/forgot-password");
  const main = page.getByRole("main");

  await main.locator("#email").fill("error@example.com");
  await main
    .getByRole("button", { name: labels.recovery.sendCode, exact: true })
    .click();
  await expect(main.getByRole("alert")).toContainText(labels.failed);
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.recovery.title,
  );
  await expect(page).toHaveURL(/\/en\/forgot-password$/);

  await main.locator("#email").fill(email);
  await main
    .getByRole("button", { name: labels.recovery.sendCode, exact: true })
    .click();
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.verificationTitle,
  );
  await expect(main.getByRole("alert")).toBeHidden();
});
