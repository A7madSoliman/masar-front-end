import { describe, expect, it } from "vitest";
import {
  ACCEPT_INVITE_RETURN_TARGET,
  buildAuthReturnPath,
  buildInviteReturnPath,
  isSafeAuthReturnPath,
  sanitizeAuthReturnPath,
} from "./return-path";

describe("auth return-path allowlist", () => {
  it("builds locale-prefixed internal return paths", () => {
    expect(buildInviteReturnPath("ar")).toBe("/ar/dashboard/accept-invite");
    expect(buildInviteReturnPath("en")).toBe("/en/dashboard/accept-invite");
    expect(buildInviteReturnPath("fr")).toBe("/fr/dashboard/accept-invite");
    expect(buildInviteReturnPath("de")).toBe("/ar/dashboard/accept-invite");
    expect(buildAuthReturnPath("en", "/booking")).toBe("/en/booking");
    expect(buildAuthReturnPath("fr", "/account/bookings")).toBe(
      "/fr/account/bookings",
    );
  });

  it("recognizes safe normalized return targets", () => {
    expect(isSafeAuthReturnPath("/dashboard")).toBe(true);
    expect(isSafeAuthReturnPath("/account/profile")).toBe(true);
    expect(isSafeAuthReturnPath("/booking")).toBe(true);
    expect(isSafeAuthReturnPath("/en/dashboard")).toBe(false);
    expect(isSafeAuthReturnPath("/login")).toBe(false);
    expect(isSafeAuthReturnPath(null)).toBe(false);
  });

  it("accepts approved localized authenticated routes and returns locale-less target", () => {
    expect(sanitizeAuthReturnPath("/ar/dashboard/accept-invite")).toBe(
      ACCEPT_INVITE_RETURN_TARGET,
    );
    expect(sanitizeAuthReturnPath("/en/dashboard/accept-invite")).toBe(
      ACCEPT_INVITE_RETURN_TARGET,
    );
    expect(sanitizeAuthReturnPath("/fr/dashboard/accept-invite")).toBe(
      ACCEPT_INVITE_RETURN_TARGET,
    );
    expect(sanitizeAuthReturnPath("/ar/dashboard")).toBe("/dashboard");
    expect(sanitizeAuthReturnPath("/en/dashboard/trips")).toBe(
      "/dashboard/trips",
    );
    expect(sanitizeAuthReturnPath("/fr/dashboard/expenses")).toBe(
      "/dashboard/expenses",
    );
    expect(sanitizeAuthReturnPath("/en/dashboard/members")).toBe(
      "/dashboard/members",
    );
    expect(sanitizeAuthReturnPath("/ar/account")).toBe("/account");
    expect(sanitizeAuthReturnPath("/en/account/bookings")).toBe(
      "/account/bookings",
    );
    expect(sanitizeAuthReturnPath("/fr/account/profile")).toBe(
      "/account/profile",
    );
    expect(sanitizeAuthReturnPath("/en/booking")).toBe("/booking");
  });

  it("rejects open redirects, encoded slashes, queries, hashes, control chars, and unapproved routes", () => {
    const rejected: unknown[] = [
      null,
      undefined,
      "",
      "https://evil.example/en/dashboard/accept-invite",
      "http://evil.example",
      "//evil.example/en/dashboard/accept-invite",
      "/\\evil.example",
      "/en/dashboard/accept-invite?token=abc",
      "/en/dashboard/accept-invite#frag",
      "/en/dashboard/accept-invite/",
      "/en/account/",
      "/en/dashboard/unknown",
      "/en/account/unknown",
      "/en/booking?step=2",
      "/en%2Fdashboard%2Faccept-invite",
      "/en/dashboard//accept-invite",
      "/en/dashboard/../login",
      "/de/dashboard/accept-invite",
      "/dashboard/accept-invite",
      "/en/login",
      "/en/signup",
      "/en/forgot-password",
      "/en/services",
      "/en/dashboard/accept-invite\n",
      " /en/dashboard/accept-invite",
      "/en/dashboard/accept-invite ",
    ];

    for (const candidate of rejected) {
      expect(
        sanitizeAuthReturnPath(candidate),
        `Expected ${String(candidate)} to be rejected`,
      ).toBeNull();
    }
  });
});
