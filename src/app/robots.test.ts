import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots", () => {
  it("disallows private and authentication locale routes without inventing a sitemap domain", () => {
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
    });
  });
});
