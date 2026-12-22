import { validPassword, validPhone } from "@/features/auth";
import { PERSONAL_ACCOUNT } from "./fixtures";

export const MIN_PROFILE_NAME_LENGTH = 2;

export type PersonalSignInMethodId = "email-password" | "google";
export type PersonalSignInMethodStatus = "active" | "preview";

export interface PersonalSignInMethod {
  id: PersonalSignInMethodId;
  status: PersonalSignInMethodStatus;
}

/**
 * Simulated personal profile held in React state only. The verified email and
 * connected sign-in methods are read-only preview data; only full name and
 * phone can be updated through the profile form.
 */
export interface PersonalProfile {
  fullName: string;
  phone: string;
  email: string;
  emailVerified: boolean;
  signInMethods: readonly PersonalSignInMethod[];
}

export const PERSONAL_PROFILE: PersonalProfile = {
  fullName: PERSONAL_ACCOUNT.name,
  phone: "+20 100 123 4567",
  email: PERSONAL_ACCOUNT.email,
  emailVerified: true,
  signInMethods: [
    { id: "email-password", status: "active" },
    { id: "google", status: "preview" },
  ],
};

export interface ProfileUpdateInput {
  fullName: string;
  phone: string;
}

export type ProfileField = "fullName" | "phone";

export type ProfileValidationError =
  "fullNameRequired" | "fullNameTooShort" | "phoneRequired" | "phoneInvalid";

export type ProfileValidationErrors = Partial<
  Record<ProfileField, ProfileValidationError>
>;

export const PROFILE_FIELD_ORDER: readonly ProfileField[] = [
  "fullName",
  "phone",
];

/** Validates editable profile fields without touching the read-only email. */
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

  if (!phone) {
    errors.phone = "phoneRequired";
  } else if (!validPhone(phone)) {
    errors.phone = "phoneInvalid";
  }

  return errors;
}

/** Returns a new profile with trimmed editable fields, preserving read-only data. */
export function applyProfileUpdate(
  profile: PersonalProfile,
  input: ProfileUpdateInput,
): PersonalProfile {
  return {
    ...profile,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
  };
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

/** Validates the simulated password change without storing any credential. */
export function validatePasswordChange(
  input: PasswordChangeInput,
): PasswordChangeErrors {
  const errors: PasswordChangeErrors = {};

  if (!input.currentPassword.trim()) {
    errors.currentPassword = "currentRequired";
  }

  if (!input.newPassword.trim()) {
    errors.newPassword = "newRequired";
  } else if (!validPassword(input.newPassword)) {
    errors.newPassword = "newTooShort";
  } else if (input.newPassword.trim() === input.currentPassword.trim()) {
    errors.newPassword = "newSameAsCurrent";
  }

  if (input.confirmPassword !== input.newPassword) {
    errors.confirmPassword = "confirmMismatch";
  }

  return errors;
}
