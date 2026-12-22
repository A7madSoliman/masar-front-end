import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const email = "private-login@example.com";
const password = "login-demo-only";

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

test("email login succeeds without OTP, leaks no credentials and shows success actions", async ({
  page,
}) => {
  const leaks: string[] = [];
  page.on("request", (request) => {
    const content = request.url() + " " + (request.postData() ?? "");
    if (
      [email, encodeURIComponent(email), password].some((value) =>
        content.includes(value),
      )
    )
      leaks.push(request.method());
  });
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
  await expect(main.locator("#email")).toHaveAttribute(
    "placeholder",
    labels.emailPlaceholder,
  );
  await expect(main.locator("#password")).toHaveAttribute(
    "placeholder",
    labels.passwordPlaceholder,
  );
  await expect(main.locator("#email")).toHaveAttribute("autocomplete", "email");
  await expect(main.locator("#password")).toHaveAttribute(
    "autocomplete",
    "current-password",
  );

  await fillLogin(page);
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(
    main.getByText(labels.login.success, { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    main.getByRole("link", { name: labels.booking }),
  ).toHaveAttribute("href", "/en/booking");
  await expect(main.getByRole("link", { name: labels.home })).toHaveAttribute(
    "href",
    /\/en\/?$/,
  );
  const finalUrl = new URL(page.url());
  expect(finalUrl.pathname).toBe("/en/login");
  expect(finalUrl.search).toBe("");
  expect(leaks).toEqual([]);
  const stored = await page.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage]),
  );
  for (const value of [email, encodeURIComponent(email), password])
    expect(stored).not.toContain(value);
});

test("Google login succeeds without OTP in French", async ({ page }) => {
  const labels = fr.auth;
  await page.goto("/fr/login");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: labels.google }).click();
  await expect(
    main.getByText(labels.login.success, { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    main.getByRole("link", { name: labels.booking }),
  ).toHaveAttribute("href", "/fr/booking");
});

test("error@example.com shows inline failure feedback and can retry", async ({
  page,
}) => {
  const labels = en.auth;
  await page.goto("/en/login");
  const main = page.getByRole("main");
  await fillLogin(page, "error@example.com");
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(main.getByRole("alert")).toContainText(labels.failed);
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.login.title,
  );
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/en\/login$/);

  await page.locator("#email").fill(email);
  await main
    .getByRole("button", { name: labels.login.submit, exact: true })
    .click();
  await expect(
    main.getByText(labels.login.success, { exact: true }),
  ).toBeVisible();
});

test("login cross-links reach localized forgot password and signup", async ({
  page,
}) => {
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
  await page.setViewportSize({ width: 375, height: 812 });
  const labels = ar.auth;
  await page.goto("/ar/login");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toContainText(
    labels.login.title,
  );
  await expect(
    main.getByRole("checkbox", { name: labels.login.remember }),
  ).toBeVisible();
  await checkWidth(page);

  await expect(
    main.getByRole("link", { name: labels.login.forgot }),
  ).toHaveAttribute("href", "/ar/forgot-password");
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
  await expect(
    main.getByText(labels.login.success, { exact: true }),
  ).toBeVisible();
  await checkWidth(page);
});

for (const [locale, labels] of Object.entries({
  ar: ar.auth,
  en: en.auth,
  fr: fr.auth,
})) {
  test(`sign-in success cross-links into the personal account in ${locale}`, async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/login`);
      const main = page.getByRole("main");
      await fillLogin(page);
      await main
        .getByRole("button", { name: labels.login.submit, exact: true })
        .click();
      await expect(
        main.getByText(labels.login.success, { exact: true }),
      ).toBeVisible();
      const accountLink = main.getByRole("link", { name: labels.account });
      await expect(accountLink).toHaveAttribute("href", `/${locale}/account`);
      await expect(accountLink).toBeVisible();
      await checkWidth(page);
      await accountLink.click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
      await expect(page.locator("[data-account-shell]")).toBeVisible();
      await expect(
        page.locator("[data-account-nav-item='profile'] a"),
      ).toHaveAttribute("href", `/${locale}/account/profile`);
      await checkWidth(page);
      const finalUrl = new URL(page.url());
      expect(finalUrl.search).toBe("");
      expect(finalUrl.hash).toBe("");
      const storage = await page.evaluate(() => ({
        local: window.localStorage.length,
        session: window.sessionStorage.length,
      }));
      expect(storage).toEqual({ local: 0, session: 0 });
    }
  });
}
