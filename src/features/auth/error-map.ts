import { ApiClientError } from "@/lib/api/client";
import {
  MAX_PASSWORD_UTF8_BYTES,
  classifyServerValidationMessage,
  isValidFullName,
  isValidStrongPassword,
  withinPasswordByteLimit,
  type FullNameValidationError,
  type LoginPasswordValidationError,
  type StrongPasswordValidationError,
} from "@/lib/validation/fields";
import type { AuthLabels } from "./simulation";

export { MAX_PASSWORD_UTF8_BYTES, withinPasswordByteLimit };

export function validFullName(value: string): boolean {
  return isValidFullName(value);
}

export function validStrongPassword(value: string): boolean {
  return isValidStrongPassword(value);
}

export function formatFullNameError(
  error: FullNameValidationError,
  labels: AuthLabels,
): string {
  switch (error) {
    case "required":
      return labels.fullNameRequired;
    case "tooShort":
      return labels.fullNameTooShort;
    case "tooLong":
      return labels.fullNameTooLong;
    case "invalidChars":
      return labels.fullNameInvalidChars;
  }
}

export function formatLoginPasswordError(
  error: LoginPasswordValidationError,
  labels: AuthLabels,
): string {
  switch (error) {
    case "required":
      return labels.passwordRequired;
    case "tooLong":
      return labels.passwordTooLong;
    case "tooShort":
      return labels.badPassword;
  }
}

export function formatStrongPasswordError(
  error: StrongPasswordValidationError,
  labels: AuthLabels,
): string {
  switch (error) {
    case "required":
      return labels.passwordRequired;
    case "tooLong":
      return labels.passwordTooLong;
    case "weak":
      return labels.weakPassword;
  }
}

export function mapAuthError(error: unknown, labels: AuthLabels): string {
  if (!(error instanceof ApiClientError)) {
    return labels.errors.generic;
  }

  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return labels.errors.invalidCredentials;
    case "EMAIL_ALREADY_EXISTS":
      return labels.errors.emailExists;
    case "INVALID_OR_EXPIRED_CODE":
      return labels.invalidCode;
    case "OTP_MAX_ATTEMPTS_EXCEEDED":
      return labels.errors.otpLocked;
    case "OTP_RESEND_COOLDOWN":
      return labels.errors.otpCooldown;
    case "EMAIL_DELIVERY_UNAVAILABLE":
      return labels.errors.emailDeliveryUnavailable;
    case "RATE_LIMIT_EXCEEDED":
      return labels.errors.rateLimited;
    case "GOOGLE_AUTH_NOT_CONFIGURED":
      return labels.errors.googleNotConfigured;
    case "GOOGLE_ACCOUNT_CONFLICT":
      return labels.errors.googleAccountConflict;
    case "INVALID_GOOGLE_TOKEN":
      return labels.errors.invalidGoogleToken;
    case "DEMO_ACCOUNT_RESTRICTED":
      return labels.errors.demoAccountRestricted;
    case "VALIDATION_ERROR":
      if (error.fieldErrors?.idToken?.length) {
        return labels.errors.invalidGoogleToken;
      }
      return labels.errors.generic;
    case "NETWORK_ERROR":
      return labels.errors.networkError;
    default:
      if (error.statusCode === 429) {
        return labels.errors.rateLimited;
      }
      if (error.statusCode === 501) {
        return labels.errors.googleNotConfigured;
      }
      return labels.errors.generic;
  }
}

export function mapAuthFieldErrors<TField extends string>(
  error: unknown,
  allowedFields: readonly TField[],
  labels: AuthLabels,
  fieldKeyMap?: Partial<Record<string, TField>>,
): Partial<Record<TField, string>> {
  if (
    !(error instanceof ApiClientError) ||
    error.code !== "VALIDATION_ERROR" ||
    !error.fieldErrors
  ) {
    return {};
  }

  const allowed = new Set<string>(allowedFields);
  const mapped: Partial<Record<TField, string>> = {};

  for (const [rawKey, messages] of Object.entries(error.fieldErrors)) {
    if (!messages || messages.length === 0) {
      continue;
    }
    const targetKey = fieldKeyMap?.[rawKey] ?? rawKey;
    if (!allowed.has(targetKey)) {
      continue;
    }
    const field = targetKey as TField;
    mapped[field] = localizedValidationFallback(rawKey, messages, labels);
  }

  return mapped;
}

function localizedValidationFallback(
  rawKey: string,
  messages: readonly string[],
  labels: AuthLabels,
): string {
  const kind = classifyServerValidationMessage(messages);
  switch (rawKey) {
    case "fullName":
      if (kind === "required") return labels.fullNameRequired;
      if (kind === "tooLong") return labels.fullNameTooLong;
      if (kind === "invalidChars") return labels.fullNameInvalidChars;
      return labels.fullNameTooShort;
    case "email":
      return labels.badEmail;
    case "phone":
      return kind === "required" ? labels.phoneRequired : labels.badPhone;
    case "password":
    case "newPassword":
      if (kind === "required") return labels.passwordRequired;
      if (kind === "tooLong") return labels.passwordTooLong;
      return labels.weakPassword;
    case "code":
      return labels.invalidCode;
    default:
      return labels.errors.generic;
  }
}
