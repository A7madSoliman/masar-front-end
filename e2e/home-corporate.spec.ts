import { expect, test } from "@playwright/test";

for (const locale of ["ar", "en", "fr"]) {
  test(`homepage corporate inquiry remains reachable in ${locale}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/" + locale);
    const section = page.locator(
      'section[aria-labelledby="corporate-heading"]',
    );
    const link = section.getByRole("link");
    await expect(section.getByRole("listitem")).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1024, 400, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await section.scrollIntoViewIfNeeded();
      expect(
        await section.evaluate((el) => {
          const glass = el
            .querySelector("a")!
            .parentElement!.getBoundingClientRect();
          const last = el
            .querySelector("li:last-child")!
            .getBoundingClientRect();
          return (
            (glass.top >= last.bottom || glass.right <= last.left) &&
            [...el.querySelectorAll("span,li,a")].every(
              (n) => n.scrollWidth <= n.clientWidth + 1,
            )
          );
        }),
      ).toBe(true);
    }
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(
      new RegExp("/" + locale + "/contact[?]topic=corporate$"),
    );
  });
}
