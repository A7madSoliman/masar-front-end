import { validateFullName } from "@/lib/validation/fields";
import type { CorporateMemberSummary, CorporateRole } from "./types";

export const MEMBER_STATUS_FILTERS = [
  "all",
  "active",
  "pending",
  "disabled",
] as const;

export type MemberStatusFilter = (typeof MEMBER_STATUS_FILTERS)[number];

export interface MemberFilters {
  status: MemberStatusFilter;
  query: string;
}

export const DEFAULT_MEMBER_FILTERS: MemberFilters = {
  status: "all",
  query: "",
};

export function hasActiveMemberFilters(filters: MemberFilters): boolean {
  return (
    filters.status !== DEFAULT_MEMBER_FILTERS.status ||
    filters.query.trim() !== ""
  );
}

export type MemberSummary = CorporateMemberSummary;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidMemberEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeMemberEmail(email));
}

export type InviteValidationError =
  | "fullNameTooShort"
  | "fullNameTooLong"
  | "fullNameInvalidChars"
  | "invalidEmail"
  | "invalidRole";

export interface InviteMemberInput {
  fullName?: string;
  email: string;
  role: CorporateRole;
}

function isCorporateRole(value: unknown): value is CorporateRole {
  return value === "admin" || value === "employee";
}

/**
 * Pure client-side validation for corporate member invitations. Preserves
 * PR #44 3-80 character bounds for the optional full name while leaving
 * duplicate detection authoritatively to `POST /api/v1/corporate/members/invite`.
 */
export function validateInviteMemberInput(input: InviteMemberInput):
  | {
      ok: true;
      payload: { email: string; role: CorporateRole; fullName?: string };
    }
  | { ok: false; error: InviteValidationError } {
  const fullName = input.fullName?.trim() ?? "";
  const fullNameIssue = validateFullName(fullName, { required: false });
  if (fullNameIssue === "tooShort") {
    return { ok: false, error: "fullNameTooShort" };
  }
  if (fullNameIssue === "tooLong") {
    return { ok: false, error: "fullNameTooLong" };
  }
  if (fullNameIssue === "invalidChars") {
    return { ok: false, error: "fullNameInvalidChars" };
  }

  const email = normalizeMemberEmail(input.email);
  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "invalidEmail" };
  }

  if (!isCorporateRole(input.role)) {
    return { ok: false, error: "invalidRole" };
  }

  return {
    ok: true,
    payload: fullName
      ? { email, role: input.role, fullName }
      : { email, role: input.role },
  };
}
