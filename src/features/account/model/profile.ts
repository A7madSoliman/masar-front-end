import type { UpdateAccountProfilePayload } from "@/lib/api/account";
import type { ActiveOrganizationMembership } from "@/lib/api/auth";
import {
  MAX_FULL_NAME_LENGTH,
  MAX_PASSWORD_UTF8_BYTES,
  MIN_FULL_NAME_LENGTH,
  validateFullName,
  validateStrongPassword,
  withinPasswordByteLimit,
} from "@/lib/validation/fields";
import {
  MAX_PHONE_RAW_LENGTH,
  validatePhoneNumber,
} from "@/lib/validation/phone";

export const MIN_PROFILE_NAME_LENGTH = MIN_FULL_NAME_LENGTH;
export const MAX_PROFILE_NAME_LENGTH = MAX_FULL_NAME_LENGTH;
export const MAX_PROFILE_PHONE_LENGTH = MAX_PHONE_RAW_LENGTH;
export const MAX_PASSWORD_LENGTH = MAX_PASSWORD_UTF8_BYTES;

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
  countryCode?: string;
}

export type ProfileField = "fullName" | "phone";

export type ProfileValidationError =
  | "fullNameRequired"
  | "fullNameTooShort"
  | "fullNameTooLong"
  | "fullNameInvalidChars"
  | "phoneInvalid"
  | "phoneTooLong";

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
  const nameIssue = validateFullName(input.fullName, { required: true });

  if (nameIssue === "required") {
    errors.fullName = "fullNameRequired";
  } else if (nameIssue === "tooShort") {
    errors.fullName = "fullNameTooShort";
  } else if (nameIssue === "tooLong") {
    errors.fullName = "fullNameTooLong";
  } else if (nameIssue === "invalidChars") {
    errors.fullName = "fullNameInvalidChars";
  }

  const phone = input.phone.trim();
  if (phone.length > MAX_PROFILE_PHONE_LENGTH) {
    errors.phone = "phoneTooLong";
  } else if (phone) {
    const phoneResult = validatePhoneNumber(phone, {
      countryCode: input.countryCode,
      required: false,
    });
    if (!phoneResult.ok) {
      errors.phone =
        phoneResult.error === "tooLong" ? "phoneTooLong" : "phoneInvalid";
    }
  }

  return errors;
}

/**
 * Builds the `PATCH /api/v1/account/profile` payload:
 * - Phone-less users leaving phone empty send `{ fullName }` only.
 * - Users with an existing phone who clear it send `{ fullName, phone: null }`.
 * - Non-empty phone sends `{ fullName, phone }` (normalized E.164 when countryCode is supplied).
 */
export function buildProfileUpdatePayload(
  current: Pick<PersonalProfile, "phone">,
  input: ProfileUpdateInput,
): UpdateAccountProfilePayload {
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();

  if (phone.length > 0) {
    if (input.countryCode) {
      const normalized = validatePhoneNumber(phone, {
        countryCode: input.countryCode,
        required: false,
      });
      if (normalized.ok && normalized.e164) {
        return { fullName, phone: normalized.e164 };
      }
    }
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
  | "currentTooLong"
  | "newRequired"
  | "newTooShort"
  | "newTooLong"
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
  } else if (!withinPasswordByteLimit(input.currentPassword)) {
    errors.currentPassword = "currentTooLong";
  }

  const newPasswordIssue = validateStrongPassword(input.newPassword);
  if (newPasswordIssue === "required") {
    errors.newPassword = "newRequired";
  } else if (newPasswordIssue === "tooLong") {
    errors.newPassword = "newTooLong";
  } else if (newPasswordIssue === "weak") {
    errors.newPassword = "newTooShort";
  } else if (input.newPassword === input.currentPassword) {
    errors.newPassword = "newSameAsCurrent";
  }

  if (input.confirmPassword !== input.newPassword) {
    errors.confirmPassword = "confirmMismatch";
  }

  return errors;
}
