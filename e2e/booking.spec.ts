import { test, expect } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

for (const [locale, messages] of Object.entries({ ar, en, fr })) {
  const labels = messages.deferred.booking.journey;
  test(`trip preview retains inputs without sending them in ${locale}`, async ({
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
    await expect(page.getByText(labels.unavailable)).toBeVisible();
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
