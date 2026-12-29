import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap, { PUBLIC_SITEMAP_PATHS } from "./sitemap";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sitemap", () => {
  it("lists all 27 localized public routes with hreflang alternates and zero private routes", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://masar.example");
    const entries = sitemap();

    expect(entries).toHaveLength(PUBLIC_SITEMAP_PATHS.length * 3);
    expect(entries).toHaveLength(27);

    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain("https://masar.example/ar");
    expect(urls).toContain("https://masar.example/en/booking");
    expect(urls).toContain("https://masar.example/fr/terms");

    for (const url of urls) {
      expect(url).not.toMatch(
        /\/(login|signup|forgot-password|dashboard|account|design-system)\b/,
      );
    }

    const homeEn = entries.find(
      (entry) => entry.url === "https://masar.example/en",
    );
    expect(homeEn?.alternates?.languages).toEqual({
      ar: "https://masar.example/ar",
      en: "https://masar.example/en",
      fr: "https://masar.example/fr",
      "x-default": "https://masar.example/ar",
    });
  });
});
