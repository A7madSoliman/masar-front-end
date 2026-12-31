import { expect, test } from "@playwright/test";

for (const locale of ["ar", "en", "fr"]) {
  test(`homepage sample reviews in ${locale} support keys and touch`, async ({
    browser,
  }) => {
    const page = await browser.newPage({
      hasTouch: true,
      reducedMotion: "reduce",
      viewport: { width: 400, height: 900 },
    });
    try {
      await page.goto("/" + locale);
      const section = page.locator('section[aria-labelledby="feedback-title"]');
      const quote = section.locator("blockquote");
      const controls = section.getByRole("button");
      const preview = section.locator("#feedback-preview");
      await expect(preview).toBeVisible();
      await expect(preview).not.toContainText(
        /ليست آراء عملاء حقيقيين|not real customer reviews|sans témoignages réels/i,
      );
      await expect(section).toHaveAccessibleDescription(
        await preview.innerText(),
      );
      await expect(quote).toContainText("1 / 2");
      await controls.first().focus();
      await page.keyboard.press(locale === "ar" ? "ArrowLeft" : "ArrowRight");
      await expect(quote).toContainText("2 / 2");
      await expect(controls.first()).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(quote).toContainText("1 / 2");
      await controls.last().tap();
      await expect(quote).toContainText("2 / 2");
      await expect(preview).toBeVisible();
      await controls.last().tap();
      await expect(quote).toContainText("1 / 2");
      for (const width of [320, 400, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await section.scrollIntoViewIfNeeded();
        const position = () =>
          controls
            .last()
            .evaluate((button) => [
              button.getBoundingClientRect().left,
              button.getBoundingClientRect().top -
                button.closest("section")!.getBoundingClientRect().top,
            ]);
        const before = await position();
        await controls.last().click();
        await expect(quote).toContainText("2 / 2");
        expect(await position()).toEqual(before);
        await controls.last().click();
        await expect(quote).toContainText("1 / 2");
        expect(
          await section.evaluate(
            (el) => el.getAnimations({ subtree: true }).length,
          ),
        ).toBe(0);
        expect(
          await section.evaluate((el) =>
            [...el.querySelectorAll("h2,blockquote,p,strong,button")].every(
              (n) =>
                n.getBoundingClientRect().left >= 0 &&
                n.getBoundingClientRect().right <= innerWidth &&
                n.scrollWidth <= n.clientWidth + 1,
            ),
          ),
        ).toBe(true);
      }
    } finally {
      await page.close();
    }
  });
}
