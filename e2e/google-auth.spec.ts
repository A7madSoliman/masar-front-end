import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  installAuthApiMock,
  MOCK_CORPORATE_USER,
  MOCK_PERSONAL_USER,
} from "./helpers/auth-mock";
import { installBookingApiMock } from "./helpers/booking-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test("Google sign-in on /login completes GIS or unconfigured fallback cleanly", async ({
  page,
}) => {
  const gsi = await installMockGoogleGsi(page, {
    credential: "e2e-login-id-token",
    buttonLabel: en.auth.google,
  });
  const authMock = await installAuthApiMock(page, {
    googleUser: MOCK_CORPORATE_USER,
  });

  await page.goto("/en/login");
  const control = page.locator("[data-google-signin-mode]");
  await expect(control).toBeVisible();
  const mode = await control.getAttribute("data-google-signin-mode");
  const main = page.getByRole("main");

  if (mode === "fallback") {
    await main.getByRole("button", { name: en.auth.google }).click();
    await expect(main.getByRole("alert")).toContainText(
      en.auth.errors.googleNotConfigured,
    );
    expect(gsi.getScriptRequests()).toHaveLength(0);
    expect(authMock.getGoogleRequests()).toHaveLength(0);
    return;
  }

  expect(mode).toBe("gis");
  await expect(control).toHaveAttribute("data-google-signin-status", "ready");
  await expect(control).toHaveAttribute("dir", "ltr");

  // 409 GOOGLE_ACCOUNT_CONFLICT maps to localized Arabic/English copy
  authMock.setGoogleError({
    status: 409,
    code: "GOOGLE_ACCOUNT_CONFLICT",
    message: "This email is already linked to another Google account",
  });
  await page.locator("[data-google-gsi-mock-button]").click();
  await expect(main.getByRole("alert")).toContainText(
    en.auth.errors.googleAccountConflict,
  );
  expect(authMock.getGoogleRequests().at(-1)).toEqual({
    idToken: "e2e-login-id-token",
  });

  // 401 INVALID_GOOGLE_TOKEN maps cleanly without leaking raw backend message
  authMock.setGoogleError({
    status: 401,
    code: "INVALID_GOOGLE_TOKEN",
    message: "Invalid Google authentication token",
  });
  await page.locator("[data-google-gsi-mock-button]").click();
  await expect(main.getByRole("alert")).toContainText(
    en.auth.errors.invalidGoogleToken,
  );

  // Success path signs in and exposes corporate dashboard link
  authMock.setGoogleError(null);
  await page.locator("[data-google-gsi-mock-button]").click();
  await expect(
    main.getByRole("heading", { level: 1, name: en.auth.login.success }),
  ).toBeVisible();
  await expect(
    main.getByRole("link", { name: en.auth.dashboard }),
  ).toHaveAttribute("href", "/en/dashboard");
});

test("Google sign-in on /signup skips OTP and /booking gateway advances after GIS", async ({
  page,
}) => {
  await installMockGoogleGsi(page, {
    credential: "e2e-signup-id-token",
    buttonLabel: fr.auth.google,
  });
  const authMock = await installAuthApiMock(page, {
    googleUser: MOCK_PERSONAL_USER,
  });
  await installBookingApiMock(page);

  await page.goto("/fr/signup");
  const signupControl = page.locator("[data-google-signin-mode]");
  await expect(signupControl).toBeVisible();
  const mode = await signupControl.getAttribute("data-google-signin-mode");

  if (mode === "fallback") {
    await page.getByRole("button", { name: fr.auth.google }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      fr.auth.errors.googleNotConfigured,
    );
    return;
  }

  await expect(signupControl).toHaveAttribute(
    "data-google-signin-status",
    "ready",
  );
  await page.locator("[data-google-gsi-mock-button]").click();
  await expect(
    page.getByRole("heading", { level: 1, name: fr.auth.success }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  // Sign out before testing booking gateway
  authMock.setCurrentUser(null);
  await page.goto("/ar/booking");
  const l = ar.deferred.booking.journey;
  const main = page.locator("main");
  await main.locator("#trip-pickup").fill("Cairo Airport");
  await main.locator("#trip-destination").fill("Zamalek");
  await main.getByRole("button", { name: l.onDemand, exact: true }).click();
  await main.getByRole("button", { name: l.next, exact: true }).click();
  await main.getByRole("button", { name: l.selectClass }).first().click();
  await main.getByRole("button", { name: l.continueNextMilestone }).click();

  const gatewayControl = main.locator("[data-google-signin-mode]");
  await expect(gatewayControl).toHaveAttribute(
    "data-google-signin-status",
    "ready",
  );
  await expect(gatewayControl).toHaveAttribute("dir", "ltr");
  await expect(
    gatewayControl.locator("[data-google-gsi-mock-button]"),
  ).toHaveAttribute("data-google-theme", "filled_black");
  await gatewayControl.locator("[data-google-gsi-mock-button]").click();

  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.locator("#email")).toHaveValue(MOCK_PERSONAL_USER.email);
});

test("Google sign-in shows localized googleLoadFailed and recovers on retry when GIS fails to load", async ({
  page,
}) => {
  const gsi = await installMockGoogleGsi(page, {
    failLoad: true,
    credential: "e2e-retry-id-token",
    buttonLabel: ar.auth.google,
  });
  await installAuthApiMock(page, { googleUser: MOCK_PERSONAL_USER });

  await page.goto("/ar/login");
  const control = page.locator("[data-google-signin-mode]");
  await expect(control).toBeVisible();
  const mode = await control.getAttribute("data-google-signin-mode");
  if (mode === "fallback") {
    return;
  }

  await expect(control).toHaveAttribute("data-google-signin-status", "error");
  gsi.setFailLoad(false);
  await page
    .getByRole("main")
    .getByRole("button", { name: ar.auth.google })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    ar.auth.errors.googleLoadFailed,
  );
  await expect(control).toHaveAttribute("data-google-signin-status", "ready");
});
