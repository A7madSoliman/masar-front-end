import { describe, expect, it } from "vitest";
import {
  HSTS_HEADER,
  buildBackendRewrites,
  buildSecurityHeaders,
  resolveBackendInternalUrl,
} from "./backend-proxy";

describe("backend-proxy config helpers", () => {
  describe("resolveBackendInternalUrl", () => {
    it("returns null when unset or whitespace only", () => {
      expect(resolveBackendInternalUrl(undefined)).toBeNull();
      expect(resolveBackendInternalUrl("")).toBeNull();
      expect(resolveBackendInternalUrl("   ")).toBeNull();
    });

    it("accepts bare http(s) origins and strips trailing slashes", () => {
      expect(resolveBackendInternalUrl("https://masar-api.onrender.com")).toBe(
        "https://masar-api.onrender.com",
      );
      expect(
        resolveBackendInternalUrl("  https://masar-api.onrender.com///  "),
      ).toBe("https://masar-api.onrender.com");
      expect(resolveBackendInternalUrl("http://127.0.0.1:4000/")).toBe(
        "http://127.0.0.1:4000",
      );
    });

    it("rejects malformed URLs, non-http protocols, credentials, paths, queries, and hashes", () => {
      const invalidCases = [
        "not-a-url",
        "///",
        "ftp://api.masar.example",
        "javascript:alert(1)",
        "https://user:pass@api.masar.example",
        "https://api.masar.example/api",
        "https://api.masar.example/api/v1/",
        "https://api.masar.example?foo=bar",
        "https://api.masar.example?",
        "https://api.masar.example#frag",
        "https://api.masar.example#",
      ];

      for (const value of invalidCases) {
        expect(
          () => resolveBackendInternalUrl(value),
          `Expected "${value}" to throw`,
        ).toThrow(/BACKEND_INTERNAL_URL/);
      }
    });
  });

  describe("buildBackendRewrites", () => {
    it("returns an empty list when no backend origin is configured", () => {
      expect(buildBackendRewrites(null)).toEqual([]);
    });

    it("maps /api/:path*, /health, and /ready to the validated backend origin", () => {
      expect(buildBackendRewrites("https://masar-api.onrender.com/")).toEqual([
        {
          source: "/api/:path*",
          destination: "https://masar-api.onrender.com/api/:path*",
        },
        {
          source: "/health",
          destination: "https://masar-api.onrender.com/health",
        },
        {
          source: "/ready",
          destination: "https://masar-api.onrender.com/ready",
        },
      ]);
    });
  });

  describe("buildSecurityHeaders", () => {
    it("omits HSTS in non-production and keeps baseline CSP GIS-compatible", () => {
      const headers = buildSecurityHeaders({ production: false });
      expect(
        headers.find((h) => h.key === "Strict-Transport-Security"),
      ).toBeUndefined();
      expect(
        headers.find((h) => h.key === "Cross-Origin-Opener-Policy"),
      ).toBeUndefined();
      expect(
        headers.find((h) => h.key === "Content-Security-Policy")?.value,
      ).toBe(
        "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
      );
    });

    it("appends Strict-Transport-Security in production", () => {
      const headers = buildSecurityHeaders({ production: true });
      expect(headers).toContainEqual(HSTS_HEADER);
      expect(
        headers.find((h) => h.key === "Cross-Origin-Opener-Policy"),
      ).toBeUndefined();
    });
  });
});
