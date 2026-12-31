import { expect, test, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { getSiteUrl } from "../src/lib/site-url";
import { installAccountApiMock } from "./helpers/account-mock";
import { installAuthApiMock, MOCK_PERSONAL_USER } from "./helpers/auth-mock";
import {
  E2E_ADMIN_USER,
  E2E_MEMBER_PENDING_ID,
  setupCorporateSession,
} from "./helpers/corporate-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";

test.beforeEach(async ({ page }) => {
  await installMockGoogleGsi(page);
});

const MESSAGES = { ar, en, fr } as const;

const PRIVATE_ROUTE_RULES = [
  "/*/dashboard",
  "/*/account",
  "/*/design-system",
  "/*/login",
  "/*/signup",
  "/*/forgot-password",
];

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "content-security-policy":
    "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
} as const;

const LANDMARK_ROUTES = [
  "/ar",
  "/en/about",
  "/fr/services",
  "/ar/corporate",
  "/en/experience",
  "/fr/contact",
  "/ar/booking",
  "/en/login",
  "/fr/signup",
  "/ar/forgot-password",
  "/en/dashboard",
  "/ar/dashboard/trips",
  "/fr/dashboard/expenses",
  "/en/dashboard/members",
  "/en/dashboard/accept-invite",
  "/ar/account",
  "/fr/account/bookings",
  "/en/account/profile",
];

async function expectSingleLandmarks(page: Page, route: string) {
  const counts = await page.evaluate(() => ({
    h1: document.querySelectorAll("h1").length,
    main: document.querySelectorAll("main").length,
    mainContent: document.querySelectorAll("main#main-content").length,
  }));
  expect(counts, route).toEqual({ h1: 1, main: 1, mainContent: 1 });
}

test("serves all baseline security headers on production responses", async ({
  request,
}) => {
  for (const path of [
    "/ar",
    "/en/login",
    "/fr/account/profile",
    "/robots.txt",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(headers[name], `${path} ${name}`).toBe(value);
    }
    expect(headers["x-powered-by"], path).toBeUndefined();
    expect(headers["cross-origin-opener-policy"], path).toBeUndefined();
  }
});

test("does not locale-redirect /health or /ready probe paths", async ({
  request,
}) => {
  for (const path of ["/health", "/ready"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).not.toBe(307);
    expect(response.status(), path).not.toBe(308);
    expect(response.headers()["location"], path).toBeUndefined();
  }
});

test("serves robots.txt with private route exclusions and validated sitemap URL", async ({
  request,
}) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain("User-Agent: *");
  expect(body).toContain("Allow: /");
  for (const rule of PRIVATE_ROUTE_RULES) {
    expect(body).toContain(`Disallow: ${rule}`);
  }
  expect(body).toContain(`Sitemap: ${getSiteUrl()}/sitemap.xml`);
});

test("serves localized sitemap.xml with 27 public URLs and zero private routes", async ({
  request,
}) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("xml");
  const xml = await response.text();
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map(
    (match) => match[1]!,
  );
  expect(locs).toHaveLength(27);
  expect(locs).toContain(`${getSiteUrl()}/ar`);
  expect(locs).toContain(`${getSiteUrl()}/en/booking`);
  expect(locs).toContain(`${getSiteUrl()}/fr/privacy`);
  for (const loc of locs) {
    expect(loc).not.toMatch(
      /\/(login|signup|forgot-password|dashboard|account|design-system)\b/,
    );
  }
});

test("serves OpenGraph PNG card and social preview meta tags on public pages", async ({
  page,
  request,
}) => {
  const ogImage = await request.get("/opengraph-image");
  expect(ogImage.status()).toBe(200);
  expect(ogImage.headers()["content-type"]).toContain("image/png");

  for (const [locale, expectedOgLocale] of [
    ["ar", "ar_EG"],
    ["en", "en_US"],
  ] as const) {
    await page.goto(`/${locale}`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
      "content",
      "website",
    );
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
      "content",
      expectedOgLocale,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      MESSAGES[locale].metadata.title,
    );
    await expect(
      page.locator('meta[property="og:description"]'),
    ).toHaveAttribute("content", MESSAGES[locale].metadata.description);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      new RegExp(`${getSiteUrl()}/opengraph-image`),
    );
    await expect(
      page.locator('meta[property="og:image:width"]'),
    ).toHaveAttribute("content", "1200");
    await expect(
      page.locator('meta[property="og:image:height"]'),
    ).toHaveAttribute("content", "630");
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      "content",
      new RegExp(`${getSiteUrl()}/opengraph-image`),
    );
  }
});

test("marks authentication, workspace and account pages noindex, nofollow", async ({
  page,
}) => {
  await installAuthApiMock(page, { initialUser: MOCK_PERSONAL_USER });
  await installAccountApiMock(page);
  for (const path of [
    "/ar/login",
    "/en/signup",
    "/fr/forgot-password",
    "/ar/dashboard",
    "/en/dashboard/accept-invite",
    "/en/account",
    "/fr/account/bookings",
    "/ar/account/profile",
  ]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  }
});

test("keeps one h1 and one main landmark across representative routes", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await setupCorporateSession(page, E2E_ADMIN_USER);
  await installAccountApiMock(page);
  for (const route of LANDMARK_ROUTES) {
    await page.goto(route);
    await expect(page.locator("h1")).toBeVisible();
    await expectSingleLandmarks(page, route);
  }
});

test("keeps one h1 and landmark while the receipt dialog is open", async ({
  page,
}) => {
  const labels = en.account.bookings;
  await installAuthApiMock(page, { initialUser: MOCK_PERSONAL_USER });
  await installAccountApiMock(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/en/account/bookings");
  await page
    .locator(
      '[data-booking-row="pbooking_0003"] [data-booking-details-trigger]',
    )
    .click();
  const dialog = page.locator("[data-booking-dialog]");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { level: 2, name: labels.dialog.title }),
  ).toBeVisible();
  for (const name of [
    labels.dialog.route,
    labels.dialog.schedule,
    labels.dialog.people,
  ]) {
    await expect(dialog.getByRole("heading", { level: 3, name })).toBeVisible();
  }
  await expectSingleLandmarks(page, "/en/account/bookings [receipt dialog]");
});

test("recovers focus to the invite action when cancelling empties a filtered member list", async ({
  page,
}) => {
  const labels = en.dashboard.members;
  await setupCorporateSession(page, E2E_ADMIN_USER);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/dashboard/members");
  await expect(page.locator("[data-member-count]")).toHaveText("6");
  await page.locator("[data-member-status-filter]").selectOption("pending");
  await expect(page.locator("[data-member-count]")).toHaveText("1");
  await page
    .locator(
      `[data-member-row="${E2E_MEMBER_PENDING_ID}"] [data-member-actions-trigger]`,
    )
    .click();
  await page
    .locator(
      `[data-member-menu="${E2E_MEMBER_PENDING_ID}"] [data-member-action="cancel"]`,
    )
    .click();

  await expect(page.locator("[data-member-row]")).toHaveCount(0);
  await expect(page.locator("[data-invite-member-trigger]")).toBeFocused();
  await expect(page.locator("[data-member-announcement]")).toHaveText(
    labels.announcements.cancelled.replace("{name}", "Salma El-Sayed"),
  );
});

test("prints dark ink on a white surface for the expenses hero", async ({
  page,
}) => {
  await setupCorporateSession(page, E2E_ADMIN_USER);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/ar/dashboard/expenses");
  await expect(page.locator("[data-expense-hero]")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  const hero = page.locator("[data-expense-hero]");
  await expect(hero).toBeVisible();

  const styles = await hero.evaluate((element) => {
    const card = getComputedStyle(element);
    const amount = element.querySelector("[data-expense-paid-spend]");
    const label = element.querySelector("p");
    const inner = element.querySelector("dl");
    if (!amount || !label || !inner) {
      throw new Error("Expected expenses hero content is unavailable");
    }
    return {
      cardBackground: card.backgroundColor,
      cardImage: card.backgroundImage,
      cardColor: card.color,
      cardShadow: card.boxShadow,
      cardBorder: card.borderTopColor,
      amountColor: getComputedStyle(amount).color,
      labelColor: getComputedStyle(label).color,
      innerColor: getComputedStyle(inner).color,
    };
  });

  expect(styles.cardBackground).toBe("rgb(255, 255, 255)");
  expect(styles.cardImage).toBe("none");
  expect(styles.cardColor).toBe("rgb(0, 0, 0)");
  expect(styles.cardShadow).toBe("none");
  expect(styles.cardBorder).toBe("rgb(51, 51, 51)");
  expect(styles.amountColor).toBe("rgb(0, 0, 0)");
  expect(styles.labelColor).toBe("rgb(0, 0, 0)");
  expect(styles.innerColor).toBe("rgb(0, 0, 0)");
});

test("renders Arabic overview pickup terminology and singular count copy consistently", async ({
  page,
}) => {
  await setupCorporateSession(page, E2E_ADMIN_USER);
  await installAccountApiMock(page);
  await page.goto("/ar/account");
  await expect(page.locator("[data-account-overview]")).toBeVisible();
  const overview = MESSAGES.ar.account.overview;
  await expect(page.locator("[data-account-overview]")).not.toContainText(
    /الالتقاط/,
  );
  await expect(page.locator("[data-account-overview]")).toContainText(
    overview.nextTrip.pickup,
  );
  await expect(page.locator("[data-account-overview]")).toContainText(
    overview.recent.pickup,
  );

  await page.goto("/en/dashboard/trips");
  await expect(page.locator("[data-trip-count]")).toHaveText("11");
  await page.locator("[data-trip-status-filter]").selectOption("completed");
  await page.locator("[data-trip-month]").selectOption("2026-11");
  await expect(page.locator("[data-trip-count]")).toHaveAttribute(
    "aria-label",
    "Showing 1 trip",
  );

  await page.goto("/fr/dashboard/trips");
  await expect(page.locator("[data-trip-count]")).toHaveText("11");
  await page.locator("[data-trip-status-filter]").selectOption("cancelled");
  await page.locator("[data-trip-month]").selectOption("2026-12");
  await expect(page.locator("[data-trip-count]")).toHaveAttribute(
    "aria-label",
    "Affichage de 1 trajet",
  );
});
