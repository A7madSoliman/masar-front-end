import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SITE_URL, getSiteUrl } from "./site-url";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getSiteUrl", () => {
  it("falls back safely to http://localhost:3000 when unset or malformed", () => {
    const fallbacks = [
      "",
      "   ",
      "not-a-url",
      "ftp://masar.example",
      "https://user:pass@masar.example",
      "https://masar.example/subpath",
      "https://masar.example?ref=1",
      "https://masar.example#top",
      "https://masar.example?",
      "https://masar.example#",
    ];
    for (const value of fallbacks) {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);
      expect(getSiteUrl(), `Expected "${value}" to fall back`).toBe(
        DEFAULT_SITE_URL,
      );
    }
  });

  it("returns the normalized bare origin when NEXT_PUBLIC_SITE_URL is valid", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://masar-mobility.vercel.app///");
    expect(getSiteUrl()).toBe("https://masar-mobility.vercel.app");

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://127.0.0.1:3100/");
    expect(getSiteUrl()).toBe("http://127.0.0.1:3100");
  });
});
