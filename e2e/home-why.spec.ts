import { expect, test } from "@playwright/test";

for (const locale of ["ar", "en", "fr"]) {
  test(`homepage benefits reflow without motion in ${locale}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/" + locale);
    const section = page.locator('section[aria-labelledby="why-heading"]');
    const items = section.locator("[data-benefit]");
    await expect(items).toHaveCount(3);
    await expect(section.locator("dt")).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 400, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await section.scrollIntoViewIfNeeded();
      const rects = await items.evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect()),
      );
      const coords = rects.map((r) => (width === 1440 ? -r.x : r.y));
      expect(coords[0]).toBeLessThan(coords[1]!);
      expect(coords[1]).toBeLessThan(coords[2]!);
      await expect(items.first()).toHaveCSS("opacity", "1");
      expect(
        await section.evaluate(
          (n) => n.getAnimations({ subtree: true }).length,
        ),
      ).toBe(0);
      if (locale === "ar" && width !== 320) {
        const box = await section.locator(":scope > div").boundingBox();
        expect(box?.width).toBe(width === 1440 ? 1376 : 368);
        // Cap-height trimming varies slightly across Chromium platforms.
        expect(
          Math.abs(box!.height - (width === 1440 ? 609 : 941)),
        ).toBeLessThanOrEqual(4);
        const band = section.locator("div:has(> dl)");
        await expect(band).toHaveCSS(
          "height",
          width === 1440 ? "240px" : "166px",
        );
      }
      for (const scale of [200, 100]) {
        await page.evaluate(
          (size) => (document.documentElement.style.fontSize = size + "%"),
          scale,
        );
        expect(
          await section.evaluate((n) => n.scrollWidth - n.clientWidth),
        ).toBe(0);
      }
    }
  });
}

test("desktop benefits stagger once and trust indicators enter together", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/ar");
  const section = page.locator('section[aria-labelledby="why-heading"]');
  await page.waitForLoadState("networkidle");
  await section.scrollIntoViewIfNeeded();
  const timings = () =>
    section.evaluate((n) =>
      n
        .getAnimations({ subtree: true })
        .map((a) => {
          const { delay, duration } = a.effect!.getTiming();
          return [delay, duration];
        })
        .sort(([a], [b]) => Number(a) - Number(b)),
    );
  await expect.poll(timings).toEqual([
    [0, 900],
    [180, 850],
    [320, 850],
    [460, 850],
    [620, 850],
    [720, 850],
    [1100, 1000],
  ]);
  const indicators = section.locator("dl");
  expect(
    await indicators.evaluate((group) =>
      group.getAnimations({ subtree: true }).map((animation) => ({
        onGroup: (animation.effect as KeyframeEffect).target === group,
        delay: animation.effect!.getTiming().delay,
        duration: animation.effect!.getTiming().duration,
        easing: animation.effect!.getTiming().easing,
      })),
    ),
  ).toEqual([
    {
      onGroup: true,
      delay: 620,
      duration: 850,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    },
  ]);
  await expect.poll(timings).toEqual([]);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator("dl")).toBeInViewport();
  expect(await timings()).toEqual([]);
});
