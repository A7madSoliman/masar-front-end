import { describe, expect, it } from "vitest";
import {
  ACCEPT_INVITE_RETURN_TARGET,
  buildInviteReturnPath,
  sanitizeAuthReturnPath,
} from "./return-path";

describe("auth return-path allowlist", () => {
  it("builds locale-prefixed invite return paths", () => {
    expect(buildInviteReturnPath("ar")).toBe("/ar/dashboard/accept-invite");
    expect(buildInviteReturnPath("en")).toBe("/en/dashboard/accept-invite");
    expect(buildInviteReturnPath("fr")).toBe("/fr/dashboard/accept-invite");
    expect(buildInviteReturnPath("de")).toBe("/ar/dashboard/accept-invite");
  });

  it("accepts only exact localized accept-invite paths and returns locale-less target", () => {
    expect(sanitizeAuthReturnPath("/ar/dashboard/accept-invite")).toBe(
      ACCEPT_INVITE_RETURN_TARGET,
    );
    expect(sanitizeAuthReturnPath("/en/dashboard/accept-invite")).toBe(
      ACCEPT_INVITE_RETURN_TARGET,
    );
    expect(sanitizeAuthReturnPath("/fr/dashboard/accept-invite")).toBe(
      ACCEPT_INVITE_RETURN_TARGET,
    );
  });

  it("rejects open redirects, encoded slashes, queries, hashes, control chars, and other routes", () => {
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
      "/en%2Fdashboard%2Faccept-invite",
      "/en/dashboard//accept-invite",
      "/de/dashboard/accept-invite",
      "/dashboard/accept-invite",
      "/en/dashboard",
      "/en/account",
      "/en/login",
      "/en/signup",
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
