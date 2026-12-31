import { describe, expect, it } from "vitest";
import type { AuthUser } from "@/lib/api/auth";
import { resolvePostLoginDestination } from "./post-login-redirect";

const personalUser: Pick<AuthUser, "memberships"> = {
  memberships: [],
};

const corporateUser: Pick<AuthUser, "memberships"> = {
  memberships: [
    {
      memberId: "mem_1",
      organizationId: "org_1",
      organizationName: "Nukhba Executive Group",
      role: "admin",
      status: "active",
      joinedAt: "2026-11-01T09:00:00.000Z",
    },
  ],
};

describe("resolvePostLoginDestination", () => {
  it("routes personal-only accounts to /account by default", () => {
    expect(resolvePostLoginDestination(personalUser)).toBe("/account");
    expect(resolvePostLoginDestination(null)).toBe("/account");
    expect(resolvePostLoginDestination(undefined)).toBe("/account");
  });

  it("routes corporate members (including demo accounts) to /dashboard by default", () => {
    expect(resolvePostLoginDestination(corporateUser)).toBe("/dashboard");
  });

  it("prefers a valid internal returnPath (normalized or locale-prefixed)", () => {
    expect(
      resolvePostLoginDestination(personalUser, "/dashboard/accept-invite"),
    ).toBe("/dashboard/accept-invite");
    expect(
      resolvePostLoginDestination(corporateUser, "/ar/account/bookings"),
    ).toBe("/account/bookings");
    expect(resolvePostLoginDestination(corporateUser, "/en/booking")).toBe(
      "/booking",
    );
    expect(resolvePostLoginDestination(personalUser, "/fr/dashboard")).toBe(
      "/dashboard",
    );
  });

  it("falls back to the account-type default when returnPath is unsafe or invalid", () => {
    const unsafePaths = [
      "https://evil.example/en/account",
      "//evil.example/en/dashboard",
      "/\\evil.example",
      "/en/account?leak=1",
      "/en/dashboard#frag",
      "/en%2Fdashboard",
      "/en/login",
      "/unknown/path",
    ];

    for (const candidate of unsafePaths) {
      expect(resolvePostLoginDestination(personalUser, candidate)).toBe(
        "/account",
      );
      expect(resolvePostLoginDestination(corporateUser, candidate)).toBe(
        "/dashboard",
      );
    }
  });
});
