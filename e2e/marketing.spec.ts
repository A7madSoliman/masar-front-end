import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { installAuthApiMock } from "./helpers/auth-mock";
import { installMockGoogleGsi } from "./helpers/google-gsi-mock";
import { installInquiryApiMock } from "./helpers/inquiry-mock";
import {
  getCairoTodayDate,
  getDefaultCairoPickupDate,
} from "../src/features/booking/model/cairo-schedule";
import { formatBookingDate } from "../src/lib/format-booking-datetime";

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
  test.beforeEach(async ({ page }) => {
    await installMockGoogleGsi(page);
  });

  test("Services keeps the photo covered and limits wave growth on wide screens", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/ar/services");
    const hero = page.locator("main section").first();
    for (const width of [1849, 1850, 1920, 2560, 3840]) {
      await page.setViewportSize({ width, height: 900 });
      const { size, wave, mask } = await hero.evaluate((element) => ({
        size: getComputedStyle(element).backgroundSize.split(",")[0],
        wave: parseFloat(getComputedStyle(element, "::before").width),
        mask: getComputedStyle(element, "::before").maskImage,
      }));
      expect(size).toBe(width >= 1850 ? "cover" : "auto calc(100% - 2px)");
      expect(wave).toBeCloseTo(Math.min(width, 1920) * 1.6185, 0);
      expect(mask !== "none").toBe(width > 1920);
    }
  });

  test("Experience keeps story downloads proportional on wide screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 3840, height: 900 });
    await page.goto("/en/experience");
    for (const alt of [
      en.mediaAlt.experienceAirport,
      en.mediaAlt.experienceCabin,
    ]) {
      const photo = page.getByRole("img", { name: alt });
      await expect(photo).toHaveAttribute("loading", "lazy");
      await photo.scrollIntoViewIfNeeded();
      const ratio = await photo.evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        const width = Number(new URL(img.currentSrc).searchParams.get("w"));
        return width / (img.clientWidth * window.devicePixelRatio);
      });
      expect(ratio).toBeGreaterThanOrEqual(1);
      expect(ratio).toBeLessThan(1.5);
    }
  });

  for (const locale of LOCALES) {
    test(`Experience content and closing actions in ${locale}`, async ({
      page,
    }) => {
      const { experience, shared } = { ar, en, fr }[locale];
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/${locale}/experience`);
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1 })).toHaveText(
        `${experience.heroLead} ${experience.heroTitle}`,
      );
      await expect(main).not.toContainText(/[?�]/);
      await expect(main.getByRole("heading", { level: 3 })).toHaveText([
        experience.standards.threeTitle,
        experience.standards.twoTitle,
        experience.standards.oneTitle,
      ]);
      for (const width of [1440, 400]) {
        await page.setViewportSize({ width, height: 900 });
        const action = main.getByRole("link");
        await expect(action).toHaveAccessibleName(
          width === 1440 ? shared.ctaCorporate : shared.ctaBook,
        );
        await expect(action).toHaveAttribute(
          "href",
          `/${locale}/${width === 1440 ? "contact?topic=corporate" : "booking"}`,
        );
      }
    });
  }
  test("leaving the Corporate quote link does not replay the hero entrance", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/en/corporate");
    const hero = page.locator("main section").first();
    const quote = hero.getByRole("link");
    await hero.evaluate((section) => {
      for (const animation of section.getAnimations({ subtree: true })) {
        animation.finish();
      }
    });
    await quote.focus();
    await page.keyboard.press("Shift+Tab");
    await expect(quote).not.toBeFocused();
    expect(await quote.evaluate((node) => getComputedStyle(node).opacity)).toBe(
      "1",
    );
  });

  test("primary actions share gold feedback without changing the glass frame", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en/corporate");
    await page.evaluate(() => document.fonts.ready);
    const hero = page.locator("main section").first().getByRole("link");
    const surface = hero.locator("span");
    const frame = () =>
      hero.evaluate((node) => {
        const style = getComputedStyle(node);
        return [
          node.getBoundingClientRect().width,
          node.getBoundingClientRect().height,
          style.background,
          style.border,
          style.padding,
          style.backdropFilter,
        ];
      });
    const initial = await frame();
    const fill = (node: Element) => {
      const style = getComputedStyle(node, "::before");
      return [style.opacity, style.backgroundImage];
    };
    expect((await surface.evaluate(fill))[0]).toBe("0");
    await hero.hover({ position: { x: 20, y: 40 } });
    await expect(surface).toHaveCSS("color", "rgb(33, 24, 12)");
    const gold = await surface.evaluate(fill);
    expect(gold).toEqual([
      "1",
      "linear-gradient(90deg, rgb(214, 163, 84), rgb(242, 205, 130) 50%, rgb(214, 163, 84))",
    ]);
    expect(await frame()).toEqual(initial);
    await hero.focus();
    await page.keyboard.press("Tab");
    const card = page.locator("article a").first();
    await expect(card).toBeFocused();
    expect(await card.evaluate(fill)).toEqual(gold);
    await expect(card).toHaveCSS("outline-style", "solid");
    const footer = page.locator("footer a.primary-cta:visible");
    await expect(footer).toHaveCSS("color", "rgb(0, 0, 0)");
    await footer.hover();
    expect(await footer.evaluate(fill)).toEqual(gold);
    await expect(footer).toHaveCSS("color", "rgb(0, 0, 0)");
    expect((await surface.evaluate(fill))[0]).toBe("0");
  });

  test("Corporate cards and actions fit each locale without JavaScript", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      for (const locale of LOCALES) {
        await page.goto(`/${locale}/corporate`);
        const main = page.getByRole("main");
        const copy = { ar, en, fr }[locale].corporate;
        await expect(main.getByRole("heading", { level: 1 })).toHaveText(
          copy.heroTitle,
        );
        await expect(main.getByRole("article")).toHaveCount(7);
        await expect(main.getByRole("listitem")).toHaveCount(4);
        const inquiry = `/${locale}/contact?topic=corporate`;
        for (const width of [320, 400, 768, 1024, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(() => document.fonts.ready);
          const links = main.locator("a:visible");
          await expect(links).toHaveCount(5);
          expect(
            await links.evaluateAll((items) =>
              items.map((item) => item.getAttribute("href")),
            ),
          ).toEqual([
            inquiry,
            inquiry,
            inquiry,
            inquiry,
            width >= 1024 ? inquiry : `/${locale}/booking`,
          ]);
          // Card glows and dashed connectors extend beyond their boxes by design.
          const offscreen = await main
            .locator("article, li, a:visible")
            .evaluateAll((items) =>
              items.some((item) => {
                const { left, right } = item.getBoundingClientRect();
                return (
                  left < -1 || right > document.documentElement.clientWidth + 1
                );
              }),
            );
          expect(offscreen, `${locale} at ${width}px`).toBe(false);
          const clipped = await main
            .locator("h1,h2,h3,p,a:visible")
            .evaluateAll((items) =>
              items
                .filter((item) => item.scrollWidth > item.clientWidth + 1)
                .map((item) => item.textContent),
            );
          expect(clipped, `${locale} at ${width}px`).toEqual([]);
        }
      }
    } finally {
      await context.close();
    }
  });
  test("Services preserves card order, support hours and responsive actions without JavaScript", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      for (const locale of LOCALES) {
        await page.goto(`/${locale}/services`);
        const main = page.getByRole("main");
        const { cards: services, details } = { ar, en, fr }[locale].services;
        const cards = main.getByRole("article");
        await expect(cards.getByRole("heading", { level: 3 })).toHaveText([
          services.airportTitle,
          services.executiveTitle,
          services.hotelsTitle,
          services.cityTitle,
          services.intercityTitle,
          services.vipTitle,
          details.oneTitle,
          details.twoTitle,
          details.threeTitle,
          details.fourTitle,
        ]);
        await expect(cards.last()).toContainText("24/7");
        await expect(cards.first()).toHaveId("point-to-point");
        await expect(cards.nth(3)).toHaveId("hourly");
        const destinations = main.locator("#destinations");
        await expect(destinations).toBeVisible();
        for (const city of ["cairo", "giza", "alexandria", "luxor", "aswan"]) {
          await expect(
            destinations.locator(`#destination-${city}`),
          ).toBeVisible();
        }
        for (const width of [320, 400, 768, 1023, 1024, 1099, 1100, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(() => document.fonts.ready);
          const columns = width >= 1100 ? 3 : width >= 768 ? 2 : 1;
          const positions = await main
            .locator("#services-catalog article")
            .evaluateAll((items) =>
              items.map((item) => item.getBoundingClientRect().left),
            );
          const row = [...new Set(positions)].sort((a, b) => a - b);
          expect(row).toHaveLength(columns);
          expect(positions).toEqual(
            Array(6 / columns)
              .fill(row)
              .flat(),
          );
          await expect(main.getByRole("link")).toHaveAttribute(
            "href",
            `/${locale}/${width >= 1024 ? "corporate" : "booking"}`,
          );
          const overflow = await cards.evaluateAll((items) => {
            const root = document.documentElement;
            // Decorative glows extend beyond the cards. Check the content boxes.
            return (
              root.scrollWidth > root.clientWidth ||
              items.some((item) => {
                const { left, right } = item.getBoundingClientRect();
                return (
                  left < 0 ||
                  right > root.clientWidth ||
                  Array.from(item.children).some(
                    (child) => child.scrollWidth > child.clientWidth,
                  )
                );
              })
            );
          });
          expect(overflow, `${locale} services at ${width}px`).toBe(false);
        }
      }
    } finally {
      await context.close();
    }
  });

  test("all localized marketing, legal, and authentication routes load cleanly with loaded images", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await installAuthApiMock(page);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Chromium logs expected unauthenticated /api/v1/auth/me 401 responses.
        if (
          text.includes("Failed to load resource") &&
          text.includes("401 (Unauthorized)")
        ) {
          return;
        }
        consoleErrors.push(text);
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
          for (const image of document.images) {
            if (!image.complete) {
              image.scrollIntoView({ block: "center", behavior: "instant" });
              await image.decode();
            }
          }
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
    test.setTimeout(120_000);
    await installAuthApiMock(page);
    const viewports = [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const locale of LOCALES) {
        for (const route of [
          "/",
          "/services",
          "/corporate",
          "/experience",
          "/contact",
        ]) {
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
    for (const lang of ["ar", "en", "fr"]) {
      await expect(
        page.locator(`header a[lang="${lang}"]:visible`),
      ).toBeVisible();
    }

    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Open navigation menu" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  test("homepage header preserves desktop spacing and mobile menu access", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ar");
    const header = page.getByRole("banner");
    const links = header.getByRole("navigation").getByRole("list");
    await expect(links).toHaveCSS("gap", "24px");
    const navBox = await links.boundingBox();
    expect(navBox).not.toBeNull();
    // Text metrics differ between Windows (DirectWrite) and Linux (FreeType),
    // so the text-driven nav width is locked to a tolerance band, not a pixel.
    expect(navBox!.width).toBeGreaterThanOrEqual(540);
    expect(navBox!.width).toBeLessThanOrEqual(570);
    const itemBoxes = await links.getByRole("listitem").evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { y: rect.y, height: rect.height };
      }),
    );
    expect(itemBoxes.length).toBeGreaterThan(0);
    for (const box of itemBoxes) {
      expect(Math.abs(box.y - itemBoxes[0]!.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(box.height - itemBoxes[0]!.height)).toBeLessThanOrEqual(
        1,
      );
    }
    const headerContainer = await header.locator(":scope > div").boundingBox();
    expect(headerContainer?.width).toBe(1280);
    expect(navBox!.x).toBeGreaterThanOrEqual(headerContainer!.x);
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(
      headerContainer!.x + headerContainer!.width,
    );
    const brandBox = await header
      .locator('a[href="/ar"]')
      .first()
      .boundingBox();
    const actionsBox = await header
      .locator(":scope > div > div")
      .last()
      .boundingBox();
    for (const sibling of [brandBox, actionsBox]) {
      const overlaps =
        navBox!.x < sibling!.x + sibling!.width &&
        sibling!.x < navBox!.x + navBox!.width &&
        navBox!.y < sibling!.y + sibling!.height &&
        sibling!.y < navBox!.y + navBox!.height;
      expect(overlaps).toBe(false);
    }
    await expect(header.locator('a[href="/ar/login"]')).toHaveCSS(
      "background-color",
      "rgb(195, 151, 84)",
    );
    const selector = header.locator("summary");
    await selector.press("Enter");
    await expect(header.getByRole("link", { name: "English" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(selector).toBeFocused();
    await page.setViewportSize({ width: 1024, height: 900 });
    const logoBox = await header.locator('a[href="/ar"]').first().boundingBox();
    expect(Math.round(logoBox!.x + logoBox!.width)).toBe(1024 - 32);
    await page.setViewportSize({ width: 400, height: 900 });
    await expect(selector).toBeHidden();
    const menu = header.getByRole("button");
    await expect(menu).toHaveCSS("width", "44px");
    await menu.press("Enter");
    await expect(header.getByRole("link", { name: "English" })).toBeVisible();
  });

  test("homepage retains its desktop and mobile geometry with motion disabled", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [width, header, hero, bar] of [
      [1440, 76, 606, 72],
      [400, 64, 724, 356],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/ar");
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("header").first()).toHaveCSS(
        "height",
        header + "px",
      );
      const section = page.locator("[data-home-hero]");
      await expect(section).toHaveCSS("height", hero + "px");
      await expect(section.locator("form")).toHaveCSS("height", bar + "px");
      await expect(section.locator("img")).toHaveCSS("animation-name", "none");
      await expect(section.locator("label").first()).toHaveCSS(
        "animation-name",
        "none",
      );
    }
  });

  test("Hero Booking Bar uses dynamic Cairo dates across locales, toggles mode, and Contact form validates and submits live inquiries", async ({
    page,
  }) => {
    await installAuthApiMock(page);
    await installInquiryApiMock(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    const hydrationErrors: string[] = [];
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /hydrat|did not match|server rendered html/i.test(message.text())
      ) {
        hydrationErrors.push(message.text());
      }
    });

    const today = getCairoTodayDate();
    const tomorrow = getDefaultCairoPickupDate();
    for (const locale of ["ar", "en", "fr"] as const) {
      await page.goto(`/${locale}`);
      const localizedHero = page.locator("[data-home-hero]");
      const localizedDateInput = localizedHero.locator('input[type="date"]');
      await expect(localizedDateInput).toHaveValue(tomorrow);
      await expect(localizedDateInput).toHaveAttribute("min", today);
      await expect(
        localizedHero.getByText(formatBookingDate(tomorrow, locale)),
      ).toBeVisible();
    }
    expect(hydrationErrors).toEqual([]);

    await page.goto("/ar");
    const hero = page.locator("[data-home-hero]");
    await expect(hero.locator('button[type="submit"]')).toBeEnabled();
    const dateInput = hero.getByLabel("التاريخ");
    const timeInput = hero.getByLabel("الوقت");
    await expect(dateInput).toBeVisible();
    await expect(timeInput).toBeVisible();
    await expect(
      hero.getByText(formatBookingDate(tomorrow, "ar")),
    ).toBeVisible();
    await expect(hero.getByText("09:00 صباحاً")).toBeVisible();
    await dateInput.fill("2027-09-20");
    await timeInput.fill("18:00");
    await expect(hero.getByText("20 سبتمبر 2027")).toBeVisible();
    await expect(hero.getByText("06:00 مساءً")).toBeVisible();

    await page.goto("/en");

    const hourlyButton = page.getByRole("button", { name: "Hourly" });
    await hourlyButton.click();
    await expect(hourlyButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Duration")).toBeVisible();

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/en\/booking$/);

    await page.goto("/en/contact");
    await page.getByRole("button", { name: en.contact.submit }).click();
    await expect(page.getByLabel(/Full name/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await page.getByLabel(/Full name/).fill("Omar Hassan");
    await page.getByLabel(/Email address/).fill("omar@example.com");
    await page.getByLabel(/Phone number/).fill("+201001234567");
    await page
      .getByLabel(/Message/)
      .fill("Interested in monthly corporate chauffeur allocation.");
    await page.getByRole("button", { name: en.contact.submit }).click();

    await expect(page.getByText(en.contact.confirmation.title)).toBeVisible();
    await expect(page.getByText("INQ-20261229-0001")).toBeVisible();
  });

  test("Service Pillars section matches desktop and mobile geometry with reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const [width, expectedCardWidth] of [
      [1440, 372],
      [400, 320],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/ar");
      await page.evaluate(() => document.fonts.ready);

      const section = page.locator("[data-home-service-pillars]");
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeVisible();
      await expect(
        section.getByRole("heading", {
          level: 2,
          name: "ركائز الخدمة الثلاث للنقل التنفيذي",
        }),
      ).toBeVisible();

      const cards = section.locator("[data-pillars-card]");
      await expect(cards).toHaveCount(3);
      for (let i = 0; i < 3; i++) {
        const box = await cards.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(Math.round(box!.width)).toBe(expectedCardWidth);
      }

      await expect(section.locator("[data-pillars-clock-float]")).toHaveCSS(
        "animation-name",
        "none",
      );

      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(hasOverflow).toBe(false);
    }
  });

  test("How It Works section matches desktop and mobile geometry with reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const [width, expectedLaptopWidth] of [
      [1440, 635],
      [400, 307],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/ar");
      await page.evaluate(() => document.fonts.ready);

      const section = page.locator("[data-home-how-it-works]");
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeVisible();
      await expect(
        section.getByRole("heading", {
          level: 2,
          name: "كيف تعمل الخدمة",
        }),
      ).toBeVisible();

      const steps = section.locator("ol > li[data-how-step]");
      await expect(steps).toHaveCount(3);
      for (let i = 0; i < 3; i++) {
        await expect(steps.nth(i)).toHaveCSS("opacity", "1");
      }

      const laptopBox = await section
        .locator("[data-how-laptop]")
        .boundingBox();
      expect(laptopBox).not.toBeNull();
      expect(Math.round(laptopBox!.width)).toBe(expectedLaptopWidth);
      if (width === 1440) {
        const headingBox = await section.locator("h2").boundingBox();
        expect(headingBox).not.toBeNull();
        expect(laptopBox!.x + laptopBox!.width).toBeLessThan(headingBox!.x);
      }

      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(hasOverflow).toBe(false);
    }
  });

  test("Shared Footer preserves desktop and mobile geometry, destination links, and hides placeholder social icons", async ({
    page,
  }) => {
    for (const width of [1440, 400] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/ar");
      await page.evaluate(() => document.fonts.ready);

      const footer = page.locator("footer[data-site-footer]");
      await footer.scrollIntoViewIfNeeded();
      await expect(footer).toBeVisible();

      await expect(
        footer.getByRole("heading", { level: 2, name: "الشركة" }),
      ).toBeVisible();
      await expect(
        footer.getByRole("heading", { level: 2, name: "الوجهات" }),
      ).toBeVisible();
      await expect(
        footer.getByRole("heading", { level: 2, name: "الخدمات" }),
      ).toBeVisible();

      await expect(
        footer.getByRole("link", { name: "الشروط والأحكام" }),
      ).toHaveAttribute("href", "/ar/terms");
      await expect(
        footer.getByRole("link", { name: "سياسة الخصوصية" }),
      ).toHaveAttribute("href", "/ar/privacy");

      await expect(
        footer.getByRole("link", { name: "القاهرة" }),
      ).toHaveAttribute("href", "/ar/services#destination-cairo");
      await expect(footer.getByRole("link", { name: "أسوان" })).toHaveAttribute(
        "href",
        "/ar/services#destination-aswan",
      );

      // Placeholder "coming soon" social icons remain hidden until live URLs exist
      await expect(footer.locator('ul[aria-label*="التواصل"]')).toHaveCount(0);

      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(hasOverflow).toBe(false);
    }
  });

  test("Shared Navbar and Footer stay consistent across direct loads, client navigation, and language switches", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Direct loads across Arabic RTL, English LTR, and French LTR secondary routes
    for (const { url, activeName } of [
      { url: "/ar/about", activeName: "من نحن" },
      { url: "/en/services", activeName: "Services" },
      { url: "/fr/corporate", activeName: "Entreprises" },
    ]) {
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);

      const header = page.locator("header");
      await expect(header).toHaveCSS("background-color", "rgb(0, 0, 0)");
      const headerBox = await header.boundingBox();
      expect(headerBox).not.toBeNull();
      expect(Math.round(headerBox!.height)).toBe(76);
      await expect(header.locator("details > summary")).toBeVisible();
      await expect(
        header.getByRole("link", { name: activeName }),
      ).toHaveAttribute("aria-current", "page");

      const footer = page.locator("footer[data-site-footer]");
      await expect(footer).toBeVisible();
    }

    // Client-side navigation from homepage to About and language switch via compact menu
    await page.goto("/ar");
    await page.locator("header").getByRole("link", { name: "من نحن" }).click();
    await expect(page).toHaveURL(/\/ar\/about$/);
    await expect(
      page.locator("header").getByRole("link", { name: "من نحن" }),
    ).toHaveAttribute("aria-current", "page");

    await page.locator("header details > summary").click();
    await page
      .locator("header details")
      .getByRole("link", { name: "English" })
      .click();
    await expect(page).toHaveURL(/\/en\/about$/);
    await expect(page.locator("header details > summary")).toBeVisible();

    // Mobile consistency on secondary route (64px single-row header + drawer language switcher)
    await page.setViewportSize({ width: 400, height: 900 });
    await page.goto("/ar/about");
    const mobileHeaderBox = await page.locator("header").boundingBox();
    expect(mobileHeaderBox).not.toBeNull();
    expect(Math.round(mobileHeaderBox!.height)).toBe(64);

    await page.getByRole("button", { name: "فتح قائمة التنقل" }).click();
    await expect(
      page.locator("header").getByRole("navigation", { name: "اختر اللغة" }),
    ).toBeVisible();
  });

  test("keeps homepage headings and sections visible when JavaScript is disabled", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    try {
      await page.goto("/ar");
      for (const selector of [
        "[data-home-service-pillars] [data-pillars-heading]",
        "[data-home-how-it-works] [data-how-heading]",
      ]) {
        const opacity = await page
          .locator(selector)
          .evaluate((el) => getComputedStyle(el).opacity);
        expect(opacity).toBe("1");
      }
    } finally {
      await context.close();
    }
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

  test("keeps LTR marketing heroes left-aligned, closing pill CTAs single-line, and trust band balanced", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const locale of ["en", "fr"] as const) {
      for (const route of ["/services", "/experience"] as const) {
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.goto(`/${locale}${route}`);
        await page.evaluate(() => document.fonts.ready);

        const h1 = page.getByRole("heading", { level: 1 });
        const box = await h1.boundingBox();
        expect(box, `${locale}${route} h1`).not.toBeNull();
        expect(box!.x, `${locale}${route} h1 starts on left half`).toBeLessThan(
          1366 / 3,
        );
        expect(
          box!.x + box!.width,
          `${locale}${route} h1 stays on left side`,
        ).toBeLessThan(1366 * 0.65);
        await expect(h1).toHaveCSS("text-align", "start");

        const closing = page.locator(
          'section[aria-labelledby="closing-title"]',
        );
        await closing.scrollIntoViewIfNeeded();
        const visibleLinks = closing.locator("a:visible");
        await expect(visibleLinks).toHaveCount(1);
        const ctaSpan = visibleLinks.first().locator("span");
        const ctaBox = await ctaSpan.boundingBox();
        expect(ctaBox).not.toBeNull();
        expect(
          ctaBox!.height,
          `${locale}${route} single-line closing CTA`,
        ).toBeLessThanOrEqual(56);
      }

      // Gold trust band at desktop and mobile
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto(`/${locale}`);
      await page.evaluate(() => document.fonts.ready);
      const band = page.locator(
        'section[aria-labelledby="why-heading"] div:has(> dl)',
      );
      await band.scrollIntoViewIfNeeded();
      const ddHeights = await band
        .locator("dd")
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().height),
        );
      for (const h of ddHeights) {
        expect(h, `${locale} single-line trust band sub-label`).toBeLessThan(
          28,
        );
      }

      await page.setViewportSize({ width: 375, height: 812 });
      await band.scrollIntoViewIfNeeded();
      const mobileOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(mobileOverflow, `${locale} 375px overflow`).toBe(0);
    }
  });
});
