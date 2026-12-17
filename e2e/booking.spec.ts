import { test, expect } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

for (const [locale, messages] of Object.entries({ ar, en, fr })) {
  const labels = messages.deferred.booking.journey;
  test(`trip search and vehicle selection work without leaking data in ${locale}`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: locale === "en" ? 1280 : 360,
      height: 800,
    });
    const leaked: string[] = [];
    page.on("request", (r) => {
      if (
        r.url().includes("PrivateTrip") ||
        r.postData()?.includes("PrivateTrip")
      )
        leaked.push(r.url());
    });
    await page.goto("/" + locale + "/booking");
    const form = page.locator("main form");
    const pickup = form.getByRole("textbox", { name: labels.pickup });
    await form.getByRole("button", { name: labels.next }).click();
    await expect(pickup).toBeFocused();
    await expect(pickup).toHaveAttribute("aria-invalid", "true");
    await pickup.fill("PrivateTrip");
    await form.getByRole("button", { name: labels.hourly }).click();
    await form.getByRole("button", { name: labels.onDemand }).click();
    await expect(form.getByText(labels.notice)).toBeVisible();
    const hours = form.getByRole("spinbutton", { name: labels.hours });
    await hours.fill("3");
    await expect(page.locator("dl")).toContainText("PrivateTrip");
    await hours.press("Enter");
    await expect(
      page.getByRole("heading", { name: labels.vehicle }),
    ).toBeFocused();
    await expect(page.getByText(labels.onDemandClassOnly)).toBeVisible();
    await expect(
      page.getByRole("button", { name: labels.selectClass }).first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: labels.selectClass })
      .first()
      .click();
    await expect(page.locator("dl")).toContainText(
      labels.classes["executive-sedan"],
    );
    await expect(form).toHaveCount(0);
    await page
      .locator("main")
      .getByRole("button", { name: labels.back, exact: true })
      .click();
    await expect(pickup).toHaveValue("PrivateTrip");
    await expect(hours).toHaveValue("3");
    await expect(page).toHaveURL(new RegExp("/" + locale + "/booking$"));
    expect(leaked).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test("homepage search bar and package cards transfer valid context without URL leakage", async ({
  page,
}) => {
  const { bookingBar, packages } = en.home;
  const labels = en.deferred.booking.journey;
  await page.emulateMedia({ reducedMotion: "reduce" });

  // 1. Submitting empty homepage search bar does not carry placeholder text
  await page.goto("/en");
  const hero = page.locator("[data-home-hero]");
  await expect(hero).not.toContainText(bookingBar.requiresJavaScript);
  await hero.getByRole("button", { name: bookingBar.submit }).click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  await expect(
    page.locator("main form").getByRole("textbox", { name: labels.pickup }),
  ).toHaveValue("");

  // 2. Submitting filled homepage search bar carries valid trip details
  await page.goto("/en");
  await expect(hero).not.toContainText(bookingBar.requiresJavaScript);
  await hero.getByLabel(bookingBar.pickupLabel).fill("Cairo Terminal 3");
  await hero.getByLabel(bookingBar.destinationLabel).fill("Four Seasons Nile");
  await hero.getByRole("button", { name: bookingBar.submit }).click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  expect(new URL(page.url()).search).toBe("");
  await expect(
    page.locator("main form").getByRole("textbox", { name: labels.pickup }),
  ).toHaveValue("Cairo Terminal 3");
  await expect(
    page
      .locator("main form")
      .getByRole("textbox", { name: labels.destination }),
  ).toHaveValue("Four Seasons Nile");

  // 3. Selecting a package card carries package context and fixed package fare
  await page.goto("/en");
  await page
    .locator('section[aria-labelledby="packages-title"]')
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/booking$/);
  expect(new URL(page.url()).search).toBe("");
  await expect(page.locator("main")).toContainText(labels.packageSelected);
  await expect(
    page
      .locator("main form")
      .getByRole("textbox", { name: labels.destination }),
  ).toHaveValue(packages.pyramids);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("keeps trip input disabled", async ({ page }) => {
    await page.goto("/en/booking");
    await expect(
      page.getByText(en.deferred.booking.journey.noJs),
    ).toBeVisible();
    await expect(page.locator("main form input").first()).toBeDisabled();
  });
});
