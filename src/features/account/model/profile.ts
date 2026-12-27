import { validPhone } from "@/features/auth";
import { validStrongPassword } from "@/features/auth/error-map";
import type { UpdateAccountProfilePayload } from "@/lib/api/account";
import type { ActiveOrganizationMembership } from "@/lib/api/auth";

export const MIN_PROFILE_NAME_LENGTH = 2;
export const MAX_PROFILE_NAME_LENGTH = 120;

export type PersonalSignInMethodId = "email-password" | "google";

export interface PersonalSignInMethod {
  id: PersonalSignInMethodId;
  linked: boolean;
}

/**
 * Authenticated Single Identity profile hydrated from `/api/v1/account/profile`.
 * Email and connected sign-in methods are read-only; only `fullName` and
 * optional `phone` can be updated via `PATCH /api/v1/account/profile`.
 */
export interface PersonalProfile {
  id: string;
  fullName: string;
  phone: string | null;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  hasPassword: boolean;
  googleLinked: boolean;
  signInMethods: readonly PersonalSignInMethod[];
  memberships: readonly ActiveOrganizationMembership[];
}

export interface ProfileUpdateInput {
  fullName: string;
  phone: string;
}

export type ProfileField = "fullName" | "phone";

export type ProfileValidationError =
  "fullNameRequired" | "fullNameTooShort" | "phoneInvalid";

export type ProfileValidationErrors = Partial<
  Record<ProfileField, ProfileValidationError>
>;

export const PROFILE_FIELD_ORDER: readonly ProfileField[] = [
  "fullName",
  "phone",
];

/**
 * Validates editable profile fields without touching read-only identity fields.
 * Phone is optional so phone-less/Google users can update `fullName` freely,
 * and users with an existing phone can clear it explicitly.
 */
export function validateProfileUpdate(
  input: ProfileUpdateInput,
): ProfileValidationErrors {
  const errors: ProfileValidationErrors = {};
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();

  if (!fullName) {
    errors.fullName = "fullNameRequired";
  } else if (fullName.length < MIN_PROFILE_NAME_LENGTH) {
    errors.fullName = "fullNameTooShort";
  }

  if (phone && !validPhone(phone)) {
    errors.phone = "phoneInvalid";
  }

  return errors;
}

/**
 * Builds the `PATCH /api/v1/account/profile` payload:
 * - Phone-less users leaving phone empty send `{ fullName }` only.
 * - Users with an existing phone who clear it send `{ fullName, phone: null }`.
 * - Non-empty phone sends `{ fullName, phone }`.
 */
export function buildProfileUpdatePayload(
  current: Pick<PersonalProfile, "phone">,
  input: ProfileUpdateInput,
): UpdateAccountProfilePayload {
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();

  if (phone.length > 0) {
    return { fullName, phone };
  }

  if (current.phone !== null) {
    return { fullName, phone: null };
  }

  return { fullName };
}

export interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export type PasswordChangeField =
  "currentPassword" | "newPassword" | "confirmPassword";

export type PasswordChangeError =
  | "currentRequired"
  | "newRequired"
  | "newTooShort"
  | "newSameAsCurrent"
  | "confirmMismatch";

export type PasswordChangeErrors = Partial<
  Record<PasswordChangeField, PasswordChangeError>
>;

export const PASSWORD_CHANGE_FIELD_ORDER: readonly PasswordChangeField[] = [
  "currentPassword",
  "newPassword",
  "confirmPassword",
];

/** Validates password change inputs against BE-002 / BE-005 rules. */
export function validatePasswordChange(
  input: PasswordChangeInput,
): PasswordChangeErrors {
  const errors: PasswordChangeErrors = {};

  if (!input.currentPassword.trim()) {
    errors.currentPassword = "currentRequired";
  }

  if (!input.newPassword.trim()) {
    errors.newPassword = "newRequired";
  } else if (!validStrongPassword(input.newPassword)) {
    errors.newPassword = "newTooShort";
  } else if (input.newPassword === input.currentPassword) {
    errors.newPassword = "newSameAsCurrent";
  }

  if (input.confirmPassword !== input.newPassword) {
    errors.confirmPassword = "confirmMismatch";
  }

  return errors;
}
