import { expect, test } from "@playwright/test";

const MARKETING_ROUTES = [
  "/",
  "/about",
  "/services",
  "/corporate",
  "/experience",
  "/contact",
  "/terms",
  "/privacy",
  "/booking",
  "/login",
] as const;

const LOCALES = ["ar", "en", "fr"] as const;

test.describe("MASAR Marketing Website", () => {
  test("all localized marketing, legal, and deferred preview routes load cleanly with loaded images", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.setViewportSize({ width: 1440, height: 900 });

    for (const locale of LOCALES) {
      for (const route of MARKETING_ROUTES) {
        const target = route === "/" ? `/${locale}` : `/${locale}${route}`;
        const response = await page.goto(target, { waitUntil: "networkidle" });

        expect(response?.status(), `status for ${target}`).toBe(200);
        await expect(
          page.getByRole("heading", { level: 1 }),
          `single H1 for ${target}`,
        ).toHaveCount(1);

        // Scroll through the page so lazy-loaded images trigger and decode cleanly.
        await page.evaluate(async () => {
          window.scrollTo(0, document.body.scrollHeight);
          await new Promise((resolve) => setTimeout(resolve, 150));
          window.scrollTo(0, 0);
        });

        const imageState = await page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll("img"));
          return imgs.map((img) => ({
            alt: img.alt,
            complete: img.complete,
            naturalWidth: img.naturalWidth,
          }));
        });

        for (const img of imageState) {
          expect(img.complete, `image complete on ${target}`).toBe(true);
          expect(
            img.naturalWidth,
            `image width > 0 on ${target}`,
          ).toBeGreaterThan(0);
        }
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("desktop navigation marks the active route and layouts have zero horizontal overflow across breakpoints", async ({
    page,
  }) => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const locale of LOCALES) {
        for (const route of ["/", "/services", "/corporate", "/contact"]) {
          const target = route === "/" ? `/${locale}` : `/${locale}${route}`;
          await page.goto(target);

          const overflow = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));

          expect(
            overflow.scrollWidth,
            `overflow check at ${viewport.width}px on ${target}`,
          ).toBeLessThanOrEqual(overflow.clientWidth);
        }
      }
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/services");
    const primaryNav = page.getByRole("navigation", {
      name: "Primary navigation",
    });
    await expect(
      primaryNav.getByRole("link", { name: "Services" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("mobile navigation drawer opens, closes, and interacts cleanly at 390x844", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en");

    const menuButton = page.getByRole("button", {
      name: "Open navigation menu",
    });
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await menuButton.click();
    const closeButton = page.getByRole("button", {
      name: "Close navigation menu",
    });
    await expect(closeButton).toHaveAttribute("aria-expanded", "true");

    const mobileNav = page.getByRole("navigation", {
      name: "Mobile navigation",
    });
    await expect(mobileNav).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Open navigation menu" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  test("Hero Booking Bar toggles mode and Contact form shows validation and honest preview notice", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");

    const hourlyButton = page.getByRole("button", { name: "Hourly" });
    await hourlyButton.click();
    await expect(hourlyButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Duration")).toBeVisible();

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/en\/booking$/);

    await page.goto("/en/contact");
    await page.getByRole("button", { name: "Preview inquiry" }).click();
    await expect(page.getByLabel(/Full name/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await page.getByLabel(/Full name/).fill("Omar Hassan");
    await page.getByLabel(/Work email/).fill("omar@example.com");
    await page.getByLabel(/Phone number/).fill("+201001234567");
    await page
      .getByLabel(/Message/)
      .fill("Interested in monthly corporate chauffeur allocation.");
    await page.getByRole("button", { name: "Preview inquiry" }).click();

    await expect(page.getByText("Contact form preview mode")).toBeVisible();
  });

  test("honors reduced-motion preference without hiding revealed sections", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ar/about");

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const headingOpacity = await page
      .getByRole("heading", { level: 1 })
      .evaluate((el) => getComputedStyle(el).opacity);
    expect(headingOpacity).toBe("1");

    const sectionHeadingOpacity = await page
      .getByRole("heading", { level: 2 })
      .last()
      .evaluate((el) => getComputedStyle(el).opacity);
    expect(sectionHeadingOpacity).toBe("1");
  });
});
