import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "./robots";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("robots", () => {
  it("disallows private and authentication locale routes and exposes the validated sitemap URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://masar.example");
    expect(robots()).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/*/dashboard",
          "/*/account",
          "/*/design-system",
          "/*/login",
          "/*/signup",
          "/*/forgot-password",
        ],
      },
      sitemap: "https://masar.example/sitemap.xml",
    });
  });

  it("falls back safely to http://localhost:3000/sitemap.xml when unset", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(robots().sitemap).toBe("http://localhost:3000/sitemap.xml");
  });
});
