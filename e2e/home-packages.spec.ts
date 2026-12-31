import { expect, test } from "@playwright/test";

const EXPECTED_AMOUNTS = [120, 240, 110, 210, 115, 85] as const;

test("package links expose live localized SSR fares on focus and mobile", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const locale of ["ar", "en", "fr"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/" + locale);
    const section = page.locator('section[aria-labelledby="packages-title"]');
    const cards = section.getByRole("link");
    await expect(cards).toHaveCount(6);
    const formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
    const first = cards.first();
    await expect(first.locator("bdi")).toHaveCSS("opacity", "0");
    await first.focus();
    await page.keyboard.press("Tab");
    const focused = cards.nth(1);
    await expect(focused).toBeFocused();
    await expect(focused.locator("bdi")).toHaveCSS("opacity", "1");
    await expect(focused.locator("bdi")).toHaveCSS("transition-duration", "0s");
    await expect(focused).not.toHaveCSS("outline-style", "none");
    await page.setViewportSize({ width: 400, height: 850 });
    const allCards = await cards.all();
    for (let i = 0; i < allCards.length; i += 1) {
      const card = allCards[i]!;
      await expect(card).toHaveAttribute("href", "/" + locale + "/booking");
      await expect(card.locator("bdi")).toHaveText(
        locale === "ar"
          ? `\u2066$${EXPECTED_AMOUNTS[i]!}\u2069`
          : formatter.format(EXPECTED_AMOUNTS[i]!),
      );
      await expect(card.locator("bdi")).toHaveCSS("opacity", "1");
    }
  }
});

test("localized and unlocalized /packages routes permanently resolve to the homepage packages anchor", async ({
  page,
}) => {
  for (const locale of ["ar", "en", "fr"]) {
    const response = await page.goto(`/${locale}/packages`);
    expect(response?.status(), `${locale} final response`).toBe(200);
    await expect(page).toHaveURL(new RegExp(`/${locale}#packages$`));
    await expect(page.locator("section#packages")).toBeVisible();
  }

  await page.context().clearCookies();
  const unlocalizedResponse = await page.goto("/packages");
  expect(unlocalizedResponse?.status()).toBe(200);
  await expect(page).toHaveURL(/\/ar#packages$/);
  await expect(page.locator("section#packages")).toBeVisible();
});

test("package captions fit at doubled text size", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const locale of ["ar", "en", "fr"]) {
    await page.goto("/" + locale);
    await page.addStyleTag({ content: "html {font-size:200%}" });
    const section = page.locator('section[aria-labelledby="packages-title"]');
    for (const width of [320, 960, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(section.locator("bdi").first()).toHaveCSS("opacity", "1");
      const fits = await section.locator("a").evaluateAll((cards) =>
        cards.every((card) => {
          const box = card.getBoundingClientRect();
          return [...card.querySelectorAll("h3,bdi")].every((label) => {
            const bounds = label.getBoundingClientRect();
            return (
              bounds.left >= box.left &&
              bounds.right <= box.right &&
              bounds.top >= box.top &&
              bounds.bottom <= box.bottom
            );
          });
        }),
      );
      expect(fits, locale + " at " + width).toBe(true);
    }
  }
});
