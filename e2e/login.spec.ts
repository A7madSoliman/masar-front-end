import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAccountApiMock } from "./helpers/account-mock";
import { installAuthApiMock, MOCK_CORPORATE_USER } from "./helpers/auth-mock";
import { installCorporateApiMock } from "./helpers/corporate-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

const email = "private-login@example.com";
const password = "LoginDemo123";

async function fillLogin(page: Page, address = email) {
  await page.locator("#email").fill(address);
  await page.locator("#password").fill(password);
}

async function checkWidth(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test("email login redirects personal accounts to /account without leaking credentials in URL or Web Storage", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installAccountApiMock(page);
  await page.goto("/en/login");
  const labels = en.auth;
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.login.title,
  );
  await expect(main.getByText(labels.login.subtitle)).toBeVisible();
  await expect(
    main.getByRole("checkbox", { name: labels.login.remember }),
  ).toBeChecked();
  await expect(main.locator("#email")).toHaveAttribute("autocomplete", "email");
  await expect(main.locator("#password")).toHaveAttribute(
    "autocomplete",
    "current-password",
  );

  await fillLogin(page);
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.locator("[data-account-shell]")).toBeVisible();
  const finalUrl = new URL(page.url());
  expect(finalUrl.pathname).toBe("/en/account");
  expect(finalUrl.search).toBe("");
  const stored = await page.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage]),
  );
  for (const value of [email, encodeURIComponent(email), password]) {
    expect(stored).not.toContain(value);
  }
});

test("Google login surfaces GOOGLE_AUTH_NOT_CONFIGURED (501) gracefully in French", async ({
  page,
}) => {
  const labels = fr.auth;
  await installMockGoogleGsi(page, { buttonLabel: labels.google });
  await installAuthApiMock(page);
  await page.goto("/fr/login");
  const main = page.getByRole("main");
  const mode = await main
    .locator("[data-google-signin-mode]")
    .getAttribute("data-google-signin-mode");
  if (mode === "gis") {
    await expect(main.locator("[data-google-signin-mode]")).toHaveAttribute(
      "data-google-signin-status",
      "ready",
    );
    await main.locator("[data-google-gsi-mock-button]").click();
  } else {
    await main.getByRole("button", { name: labels.google }).click();
  }
  await expect(main.getByRole("alert")).toContainText(
    labels.errors.googleNotConfigured,
  );
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.login.title,
  );
});

test("401 invalid credentials shows localized alert and retries cleanly", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installAccountApiMock(page);
  const labels = en.auth;
  await page.goto("/en/login");
  const main = page.getByRole("main");
  await fillLogin(page, "error@example.com");
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(main.getByRole("alert")).toContainText(
    labels.errors.invalidCredentials,
  );
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.login.title,
  );

  await page.locator("#email").fill(email);
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(page).toHaveURL(/\/en\/account$/);
});

test("GET /api/v1/auth/me hydrates Single Identity header controls and logout clears session", async ({
  page,
}) => {
  const mock = await installAuthApiMock(page, {
    initialUser: MOCK_CORPORATE_USER,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  const header = page.getByRole("banner");
  await expect(header.locator('a[href="/en/account"]')).toBeVisible();
  await expect(header.locator('a[href="/en/dashboard"]')).toBeVisible();

  await header.locator("[data-header-sign-out]").click();
  await expect(header.locator('a[href="/en/login"]')).toBeVisible();
  expect(mock.getCurrentUser()).toBeNull();
});

test("delayed /auth/me never flashes Sign in in the header for a signed-in visitor", async ({
  page,
}) => {
  await installAuthApiMock(page, {
    initialUser: MOCK_CORPORATE_USER,
    meDelayMs: 1200,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  const header = page.getByRole("banner");
  const loading = header.locator("[data-header-auth-loading]");
  await expect(loading).toBeVisible();
  await expect(loading.locator("[data-auth-skeleton-item]")).toHaveCount(3);
  await expect(header.locator('a[href="/en/login"]')).toHaveCount(0);
  await expect(header.locator('a[href="/en/account"]')).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test("transient /auth/me failures stay neutral, show a retry card, and recover without flashing Sign in", async ({
  page,
}) => {
  const authMock = await installAuthApiMock(page, {
    initialUser: MOCK_CORPORATE_USER,
    meFailureCount: 3,
    meFailureStatus: 503,
  });
  await installCorporateApiMock(page, {
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/login", { waitUntil: "domcontentloaded" });
  const main = page.getByRole("main");
  const header = page.getByRole("banner");

  await expect(main.locator("[data-auth-session-error]")).toBeVisible({
    timeout: 5000,
  });
  await expect(main.locator("[data-auth-session-error]")).toContainText(
    en.auth.sessionUnavailable,
  );
  await expect(main.locator("#email")).toHaveCount(0);
  await expect(
    header.getByRole("link", { name: en.nav.login, exact: true }),
  ).toHaveCount(0);
  const loading = header.locator("[data-header-auth-loading]");
  await expect(loading).toBeVisible();
  await expect(loading.locator("[data-auth-skeleton-item]")).toHaveCount(3);

  await main.getByRole("button", { name: en.auth.sessionRetry }).click();
  await expect(page).toHaveURL(/\/en\/dashboard$/);
});

test("logged-out visitor refreshing /ar with delayed 401 /auth/me sees Sign in directly with no header skeleton", async ({
  page,
}) => {
  await installAuthApiMock(page, {
    initialUser: null,
    meDelayMs: 800,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/ar", { waitUntil: "domcontentloaded" });
  const header = page.getByRole("banner");
  const loginLink = header.locator('a[href="/ar/login"]');

  await expect(loginLink).toBeVisible();
  await expect(loginLink).toHaveText(ar.nav.login);
  await expect(header.locator("[data-header-auth-loading]")).toHaveCount(0);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(loginLink).toBeVisible();
  await expect(header.locator("[data-header-auth-loading]")).toHaveCount(0);
  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });
});

test("authenticated corporate visitor on /login sees a neutral session check and is redirected to /dashboard", async ({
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
  await page.goto("/en/login", { waitUntil: "domcontentloaded" });
  const main = page.getByRole("main");
  const loading = main.locator("[data-auth-session-loading]");
  await expect(loading).toHaveAttribute("aria-busy", "true");
  await expect(loading).toContainText(en.auth.checkingSession);
  await expect(main.locator("#email")).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: en.auth.login.submit, exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await expect(page.locator("[data-workspace-shell]")).toBeVisible();
});

test("login cross-links reach localized forgot password and signup", async ({
  page,
}) => {
  await installAuthApiMock(page);
  const labels = en.auth;
  await page.goto("/en/login");
  const main = page.getByRole("main");
  const forgot = main.getByRole("link", { name: labels.login.forgot });
  await expect(forgot).toHaveAttribute("href", "/en/forgot-password");
  await forgot.click();
  await expect(page).toHaveURL(/\/en\/forgot-password$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    labels.recovery.title,
  );

  await page.goto("/en/login");
  const signup = main.getByRole("link", { name: labels.login.createAccount });
  await expect(signup).toHaveAttribute("href", "/en/signup");
  await signup.click();
  await expect(page).toHaveURL(/\/en\/signup$/);
});

test("login card fits above the fold on laptop viewports across all locales", async ({
  page,
}) => {
  await installAuthApiMock(page);
  for (const [width, height] of [
    [1366, 768],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const [locale, labels] of Object.entries({
      ar: ar.auth,
      en: en.auth,
      fr: fr.auth,
    })) {
      await page.goto(`/${locale}/login`);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        labels.login.title,
      );
      const card = page.locator("[data-auth-card]");
      const box = await card.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
      await expect(
        card.getByRole("button", { name: labels.login.submit, exact: true }),
      ).toBeVisible();
      await expect(card.getByText(labels.login.noAccount)).toBeVisible();
      await checkWidth(page);
    }
  }
});

test("Arabic login at 375px has zero horizontal overflow across states", async ({
  page,
}) => {
  await installAuthApiMock(page);
  await installAccountApiMock(page);
  await page.setViewportSize({ width: 375, height: 812 });
  const labels = ar.auth;
  await page.goto("/ar/login");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.login.title,
  );
  await checkWidth(page);

  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(main.getByText(labels.badEmail)).toBeVisible();
  await checkWidth(page);

  await fillLogin(page);
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(page).toHaveURL(/\/ar\/account$/);
  await expect(page.locator("[data-account-shell]")).toBeVisible();
  await checkWidth(page);
});

for (const [locale, labels] of Object.entries({
  ar: ar.auth,
  en: en.auth,
  fr: fr.auth,
})) {
  test(`sign-in auto-redirects into the personal account in ${locale}`, async ({
    page,
  }) => {
    const authMock = await installAuthApiMock(page);
    await installAccountApiMock(page);
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 375, height: 812 },
    ]) {
      authMock.setCurrentUser(null);
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/login`);
      const main = page.getByRole("main");
      await fillLogin(page);
      await main
        .getByRole("button", { name: labels.login.submit, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
      await expect(page.locator("[data-account-shell]")).toBeVisible();
      await checkWidth(page);
      const storage = await page.evaluate(() => ({
        local: window.localStorage.length,
        session: window.sessionStorage.length,
      }));
      expect(storage).toEqual({ local: 0, session: 0 });
    }
  });
}
