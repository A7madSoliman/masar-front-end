import { ApiClientError } from "@/lib/api/client";
import type { AuthLabels } from "./simulation";

export const MAX_PASSWORD_UTF8_BYTES = 72;

const utf8Encoder = new TextEncoder();

export function withinPasswordByteLimit(value: string): boolean {
  return utf8Encoder.encode(value).length <= MAX_PASSWORD_UTF8_BYTES;
}

export function validFullName(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 2 && trimmed.length <= 120;
}

export function validStrongPassword(value: string): boolean {
  return (
    value.trim().length >= 8 &&
    withinPasswordByteLimit(value) &&
    /[A-Za-z]/.test(value) &&
    /\d/.test(value)
  );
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
    case "RATE_LIMIT_EXCEEDED":
      return labels.errors.rateLimited;
    case "GOOGLE_AUTH_NOT_CONFIGURED":
      return labels.errors.googleNotConfigured;
    case "GOOGLE_ACCOUNT_CONFLICT":
      return labels.errors.googleAccountConflict;
    case "INVALID_GOOGLE_TOKEN":
      return labels.errors.invalidGoogleToken;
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
    mapped[field] = localizedValidationFallback(rawKey, labels);
  }

  return mapped;
}

function localizedValidationFallback(
  rawKey: string,
  labels: AuthLabels,
): string {
  switch (rawKey) {
    case "fullName":
      return labels.badFullName;
    case "email":
      return labels.badEmail;
    case "phone":
      return labels.badPhone;
    case "password":
    case "newPassword":
      return labels.weakPassword;
    case "code":
      return labels.invalidCode;
    default:
      return labels.errors.generic;
  }
}
