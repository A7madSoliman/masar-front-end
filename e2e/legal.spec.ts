import { expect, test } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

test.use({ javaScriptEnabled: false });

for (const [locale, messages] of Object.entries({ ar, en, fr })) {
  for (const route of ["privacy", "terms"] as const) {
    test(`${locale} ${route} is readable without scripts`, async ({ page }) => {
      const copy = messages.legal[route];
      await page.goto(`/${locale}/${route}`);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      const article = page.getByRole("article");
      await expect(article.getByRole("heading", { level: 1 })).toHaveText(
        copy.title,
      );
      await expect(article.getByRole("heading", { level: 2 })).toHaveText([
        copy.sections.oneTitle,
        copy.sections.twoTitle,
        copy.sections.threeTitle,
      ]);
      await expect(
        article.getByText(`${copy.noticeTitle} · ${copy.noticeBody}`, {
          exact: false,
        }),
      ).toBeVisible();
      await expect(article).not.toContainText(
        /مسودة بانتظار الاعتماد القانوني|Draft pending legal approval|Projet en attente de validation juridique/i,
      );
      await expect(article.locator("section p")).toHaveText([
        copy.sections.oneBody,
        copy.sections.twoBody,
        copy.sections.threeBody,
      ]);
      for (const width of [320, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    });
  }
}
