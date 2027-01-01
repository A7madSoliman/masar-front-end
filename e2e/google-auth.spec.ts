import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAccountApiMock } from "./helpers/account-mock";
import {
  installAuthApiMock,
  MOCK_CORPORATE_USER,
  MOCK_PERSONAL_USER,
} from "./helpers/auth-mock";
import { installBookingApiMock } from "./helpers/booking-mock";
import { installCorporateApiMock } from "./helpers/corporate-mock";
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
  await installCorporateApiMock(page, {
    getCurrentUser: authMock.getCurrentUser,
    setCurrentUser: authMock.setCurrentUser,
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

  // Success path signs in and redirects corporate members to /dashboard
  authMock.setGoogleError(null);
  await page.locator("[data-google-gsi-mock-button]").click();
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await expect(page.locator("[data-workspace-shell]")).toBeVisible();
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
  await installAccountApiMock(page);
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
  await expect(page).toHaveURL(/\/fr\/account$/);
  await expect(page.locator("[data-account-shell]")).toBeVisible();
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
  await expect(main.locator("#name")).toHaveAttribute("readonly", "");
  await expect(main.locator("#phone")).toHaveAttribute("readonly", "");
  await expect(main.locator("#phone-country")).toBeDisabled();
});

test("Google sign-in user with phone: null keeps booking phone editable while locking name and email", async ({
  page,
}) => {
  await installMockGoogleGsi(page, {
    credential: "e2e-nophone-id-token",
    buttonLabel: en.auth.google,
  });
  const googleNoPhoneUser = {
    ...MOCK_PERSONAL_USER,
    id: "usr_e2e_google_nophone",
    email: "google-nophone@example.com",
    fullName: "Nour El-Din",
    phone: null,
  };
  await installAuthApiMock(page, {
    initialUser: googleNoPhoneUser,
    googleUser: googleNoPhoneUser,
  });
  await installBookingApiMock(page);
  const l = en.deferred.booking.journey;

  await page.goto("/en/booking");
  const main = page.locator("main");
  await main.locator("#trip-pickup").fill("Cairo Airport");
  await main.locator("#trip-destination").fill("Zamalek");
  await main.getByRole("button", { name: l.onDemand, exact: true }).click();
  await main.getByRole("button", { name: l.next, exact: true }).click();
  await main.getByRole("button", { name: l.selectClass }).first().click();
  await main.getByRole("button", { name: l.continueNextMilestone }).click();

  await expect(main.getByRole("heading", { name: l.details })).toBeFocused();
  await expect(main.locator("#name")).toHaveValue("Nour El-Din");
  await expect(main.locator("#name")).toHaveAttribute("readonly", "");
  await expect(main.locator("#email")).toHaveValue(
    "google-nophone@example.com",
  );
  await expect(main.locator("#email")).toHaveAttribute("readonly", "");
  await expect(main.locator("#phone")).not.toHaveAttribute("readonly");
  await expect(main.locator("#phone-country")).not.toBeDisabled();
  await expect(
    main.locator(
      '[data-booking-phone-profile-hint] a[href$="/account/profile"]',
    ),
  ).toBeVisible();

  await main.locator("#phone").fill("01001234567");
  await main.getByRole("button", { name: l.check, exact: true }).click();
  await expect(main.getByRole("heading", { name: l.review })).toBeFocused();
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
