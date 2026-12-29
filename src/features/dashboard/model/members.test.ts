import { describe, expect, it } from "vitest";
import {
  DEFAULT_MEMBER_FILTERS,
  hasActiveMemberFilters,
  isValidMemberEmail,
  normalizeMemberEmail,
  validateInviteMemberInput,
} from "./members";
import type { CorporateRole } from "./types";

describe("corporate member filter and invite validation helpers", () => {
  it("detects active member filters without treating whitespace as search", () => {
    expect(hasActiveMemberFilters(DEFAULT_MEMBER_FILTERS)).toBe(false);
    expect(
      hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, query: "   " }),
    ).toBe(false);
    expect(
      hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, status: "pending" }),
    ).toBe(true);
    expect(
      hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, query: "salma" }),
    ).toBe(true);
  });

  it("normalizes and validates work emails", () => {
    expect(normalizeMemberEmail("  Nour.Adel@Nukhba.Example  ")).toBe(
      "nour.adel@nukhba.example",
    );
    expect(isValidMemberEmail("user@company.com")).toBe(true);
    expect(isValidMemberEmail("not-an-email")).toBe(false);
    expect(isValidMemberEmail("   ")).toBe(false);
  });

  it("validates optional full name with PR #44 3-80 character bounds and omits blank fullName", () => {
    expect(
      validateInviteMemberInput({
        fullName: "   ",
        email: "  New.User@Nukhba.Example ",
        role: "employee",
      }),
    ).toEqual({
      ok: true,
      payload: { email: "new.user@nukhba.example", role: "employee" },
    });

    expect(
      validateInviteMemberInput({
        fullName: "  Nour Adel  ",
        email: "Nour.Adel@Nukhba.Example",
        role: "admin",
      }),
    ).toEqual({
      ok: true,
      payload: {
        email: "nour.adel@nukhba.example",
        role: "admin",
        fullName: "Nour Adel",
      },
    });

    expect(
      validateInviteMemberInput({
        fullName: "Ab",
        email: "short@nukhba.example",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "fullNameTooShort" });

    expect(
      validateInviteMemberInput({
        fullName: "A".repeat(81),
        email: "long@nukhba.example",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "fullNameTooLong" });

    expect(
      validateInviteMemberInput({
        email: "bad-email",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "invalidEmail" });

    expect(
      validateInviteMemberInput({
        email: "valid@nukhba.example",
        role: "owner" as CorporateRole,
      }),
    ).toEqual({ ok: false, error: "invalidRole" });
  });
});
