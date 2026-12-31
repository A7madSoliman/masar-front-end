import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { installAuthApiMock, MOCK_PERSONAL_USER } from "./helpers/auth-mock";
import {
  E2E_ADMIN_USER,
  E2E_NO_ORG_USER,
  E2E_VALID_INVITE_TOKEN,
  installCorporateApiMock,
} from "./helpers/corporate-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

test("cold-click Arabic invite link preserves token across email login and clears sessionStorage on accept", async ({
  page,
}) => {
  const authMock = await installAuthApiMock(page, { initialUser: null });
  await installCorporateApiMock(page, {
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
  });

  await page.goto(
    `/ar/dashboard/accept-invite?token=${E2E_VALID_INVITE_TOKEN}`,
  );

  // URL token scrubbed immediately while logged-out prompt stays visible
  await expect(page).toHaveURL(/\/ar\/dashboard\/accept-invite$/);
  expect(new URL(page.url()).search).toBe("");
  await expect(
    page.locator("[data-invite-accept-auth-required]"),
  ).toBeVisible();
  await expect(page.locator("[data-invite-saved-notice]")).toBeVisible();

  // Navigate to login with safe ?next= param
  await page.locator("[data-invite-accept-login]").click();
  await expect(page).toHaveURL(
    /\/ar\/login\?next=%2Far%2Fdashboard%2Faccept-invite$/,
  );

  await page.locator("#email").fill(MOCK_PERSONAL_USER.email);
  await page.locator("#password").fill("StrongPass123");
  await page
    .getByRole("main")
    .getByRole("button", { name: ar.auth.login.submit, exact: true })
    .click();

  // Returned directly to accept-invite with token prefilled (explicit Accept click required)
  await expect(page).toHaveURL(/\/ar\/dashboard\/accept-invite$/);
  const input = page.locator("[data-invite-token-input]");
  await expect(input).toHaveValue(E2E_VALID_INVITE_TOKEN);
  await expect(page.locator("[data-invite-saved-notice]")).toBeVisible();

  await page.locator("[data-invite-accept-submit]").click();
  await expect(page).toHaveURL(/\/ar\/dashboard$/);

  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });
});

test("cold-click English invite link returns via Google Sign-In when GIS is enabled", async ({
  page,
}) => {
  await installMockGoogleGsi(page, {
    credential: "e2e-invite-gis-token",
    buttonLabel: en.auth.google,
  });
  const authMock = await installAuthApiMock(page, {
    initialUser: null,
    googleUser: E2E_NO_ORG_USER,
  });
  await installCorporateApiMock(page, {
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
  });

  await page.goto(
    `/en/dashboard/accept-invite?token=${E2E_VALID_INVITE_TOKEN}`,
  );
  await expect(page).toHaveURL(/\/en\/dashboard\/accept-invite$/);
  await page.locator("[data-invite-accept-login]").click();
  await expect(page).toHaveURL(
    /\/en\/login\?next=%2Fen%2Fdashboard%2Faccept-invite$/,
  );

  const control = page.locator("[data-google-signin-mode]");
  const mode = await control.getAttribute("data-google-signin-mode");
  if (mode !== "gis") {
    return;
  }

  await expect(control).toHaveAttribute("data-google-signin-status", "ready");
  await page.locator("[data-google-gsi-mock-button]").click();

  await expect(page).toHaveURL(/\/en\/dashboard\/accept-invite$/);
  await expect(page.locator("[data-invite-token-input]")).toHaveValue(
    E2E_VALID_INVITE_TOKEN,
  );
  await page.locator("[data-invite-accept-submit]").click();
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
});

test("rejects unsafe external ?next= parameter on /login without redirecting off-origin", async ({
  page,
  baseURL,
}) => {
  const authMock = await installAuthApiMock(page, { initialUser: null });
  await installCorporateApiMock(page, {
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
  });
  await page.goto(
    `/en/login?next=${encodeURIComponent("https://evil.example/steal")}`,
  );
  await page.locator("#email").fill(E2E_ADMIN_USER.email);
  await page.locator("#password").fill("StrongPass123");
  await page
    .getByRole("main")
    .getByRole("button", { name: en.auth.login.submit, exact: true })
    .click();

  await expect(page).toHaveURL(/\/en\/dashboard$/);
  expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
  expect(new URL(page.url()).pathname).toBe("/en/dashboard");
});
