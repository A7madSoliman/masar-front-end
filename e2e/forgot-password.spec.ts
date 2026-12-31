import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAuthApiMock, MOCK_CORPORATE_USER } from "./helpers/auth-mock";
import { installCorporateApiMock } from "./helpers/corporate-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

const email = "private-recovery@example.com";
const newPassword = "RecoveryDemo123";

async function checkWidth(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test("authenticated corporate visitor on /forgot-password sees a neutral session check and redirects to /dashboard", async ({
  page,
}) => {
  const authMock = await installAuthApiMock(page, {
    initialUser: MOCK_CORPORATE_USER,
    meDelayMs: 1200,
  });
  await installCorporateApiMock(page, {
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/forgot-password", { waitUntil: "domcontentloaded" });
  const main = page.getByRole("main");
  const loading = main.locator("[data-auth-session-loading]");
  await expect(loading).toHaveAttribute("aria-busy", "true");
  await expect(loading).toContainText(en.auth.checkingSession);
  await expect(main.locator("#email")).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: en.auth.recovery.sendCode, exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await expect(page.locator("[data-workspace-shell]")).toBeVisible();
});

for (const [locale, labels] of Object.entries({
  en: en.auth,
  fr: fr.auth,
  ar: ar.auth,
})) {
  test(`4-step password recovery completes via BE-002 API and returns to login in ${locale}`, async ({
    page,
  }) => {
    await installAuthApiMock(page);
    if (locale === "ar") {
      await page.setViewportSize({ width: 375, height: 812 });
    }

    await page.goto("/" + locale + "/forgot-password");
    const main = page.getByRole("main");

    // Step 1 — Email request
    await expect(main.getByRole("heading", { level: 1 })).toContainText(
      labels.recovery.title,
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

    const loginLink = main.getByRole("link", {
      name: labels.recovery.backToLogin,
    });
    await expect(loginLink).toHaveAttribute("href", "/" + locale + "/login");
    await loginLink.click();
    await expect(page).toHaveURL(new RegExp("/" + locale + "/login$"));

    const stored = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage]),
    );
    for (const value of [email, newPassword, "123456"]) {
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
      await installAuthApiMock(page);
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

async function attemptUnrecoverableAccount(
  page: Page,
  emailAddress: string,
): Promise<string> {
  const labels = en.auth;
  await page.goto("/en/forgot-password");
  const main = page.getByRole("main");

  await main.locator("#email").fill(emailAddress);
  await main
    .getByRole("button", { name: labels.recovery.sendCode, exact: true })
    .click();
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.verificationTitle,
  );
  await expect(main.locator("#otp-1")).toBeFocused();

  await page.keyboard.type("123456");
  await expect(main.locator("#otp-6")).toHaveValue("6");
  await main.getByRole("button", { name: labels.verify, exact: true }).click();
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.recovery.resetTitle,
  );

  await main.locator("#password").fill(newPassword);
  await main.locator("#confirmPassword").fill(newPassword);
  await main.getByRole("button", { name: labels.verify, exact: true }).click();

  const alert = main.getByRole("alert");
  await expect(alert).toContainText(labels.invalidCode);
  await expect(main.getByText(labels.errors.demoAccountRestricted)).toHaveCount(
    0,
  );
  await expect(
    main.getByRole("button", { name: labels.recovery.backToCode, exact: true }),
  ).toBeVisible();
  return ((await alert.textContent()) ?? "").trim();
}

test("protected demo recovery matches an unknown email identically without leaking demo restrictions", async ({
  page,
}) => {
  const protectedEmail = "portfolio.demo@masar.example";
  const unknownEmail = "unknown-recovery@example.com";
  await installAuthApiMock(page, { protectedDemoEmails: [protectedEmail] });

  const protectedAlert = await attemptUnrecoverableAccount(
    page,
    protectedEmail,
  );
  const unknownAlert = await attemptUnrecoverableAccount(page, unknownEmail);

  expect(protectedAlert).toBe(unknownAlert);
  expect(protectedAlert).toContain(en.auth.invalidCode);
});

test("rate-limited forgot-password request shows localized alert and retries cleanly", async ({
  page,
}) => {
  await installAuthApiMock(page);
  const labels = en.auth;
  await page.goto("/en/forgot-password");
  const main = page.getByRole("main");

  await main.locator("#email").fill("error@example.com");
  await main
    .getByRole("button", { name: labels.recovery.sendCode, exact: true })
    .click();
  await expect(main.getByRole("alert")).toContainText(
    labels.errors.rateLimited,
  );
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.recovery.title,
  );

  await main.locator("#email").fill(email);
  await main
    .getByRole("button", { name: labels.recovery.sendCode, exact: true })
    .click();
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.verificationTitle,
  );
  await expect(main.getByRole("alert")).toBeHidden();
});
