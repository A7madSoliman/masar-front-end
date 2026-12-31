export const MIN_FULL_NAME_LENGTH = 3;
export const MAX_FULL_NAME_LENGTH = 80;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_UTF8_BYTES = 72;

const utf8Encoder = new TextEncoder();

/**
 * Mirrors the backend `PERSON_NAME_PATTERN` (BE-010): Unicode letters and
 * combining marks (Arabic, English, French) with single internal spaces,
 * hyphens, or apostrophes. Digits, markup/code fragments, emoji, and all other
 * symbols are rejected.
 */
export const PERSON_NAME_PATTERN =
  /^[\p{L}\p{M}]+(?:(?: +|[-'’])[\p{L}\p{M}]+)*$/u;

export type FullNameValidationError =
  "required" | "tooShort" | "tooLong" | "invalidChars";

/**
 * Normalizes person names to Unicode NFC so decomposed accented letters match
 * the backend canonical form.
 */
export function normalizePersonName(value: string): string {
  return value.normalize("NFC");
}

export type LoginPasswordValidationError = "required" | "tooShort" | "tooLong";

export type StrongPasswordValidationError = "required" | "weak" | "tooLong";

/**
 * Enforces the bcrypt 72 UTF-8 byte ceiling silently without exposing
 * implementation details in user-facing copy.
 */
export function withinPasswordByteLimit(value: string): boolean {
  return utf8Encoder.encode(value).length <= MAX_PASSWORD_UTF8_BYTES;
}

/**
 * Validates a full name using realistic 3-80 character bounds and the shared
 * Unicode letter allowlist (NFC-normalized).
 * When `required` is false (e.g. optional corporate invite name), empty input is valid.
 */
export function validateFullName(
  value: string,
  { required = true }: { required?: boolean } = {},
): FullNameValidationError | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? "required" : null;
  }
  const normalized = normalizePersonName(trimmed);
  if (normalized.length < MIN_FULL_NAME_LENGTH) {
    return "tooShort";
  }
  if (normalized.length > MAX_FULL_NAME_LENGTH) {
    return "tooLong";
  }
  if (!PERSON_NAME_PATTERN.test(normalized)) {
    return "invalidChars";
  }
  return null;
}

export function isValidFullName(value: string): boolean {
  return validateFullName(value, { required: true }) === null;
}

/**
 * Validates a login password with contextual required / tooShort / tooLong results.
 */
export function validateLoginPassword(
  value: string,
): LoginPasswordValidationError | null {
  if (!value.trim()) {
    return "required";
  }
  if (!withinPasswordByteLimit(value)) {
    return "tooLong";
  }
  if (value.trim().length < MIN_PASSWORD_LENGTH) {
    return "tooShort";
  }
  return null;
}

/**
 * Validates a newly created password (signup, reset, password change):
 * at least 8 trimmed characters with ASCII letters and digits, within 72 UTF-8 bytes.
 */
export function validateStrongPassword(
  value: string,
): StrongPasswordValidationError | null {
  if (!value.trim()) {
    return "required";
  }
  if (!withinPasswordByteLimit(value)) {
    return "tooLong";
  }
  if (
    value.trim().length < MIN_PASSWORD_LENGTH ||
    !/[A-Za-z]/.test(value) ||
    !/\d/.test(value)
  ) {
    return "weak";
  }
  return null;
}

export function isValidStrongPassword(value: string): boolean {
  return validateStrongPassword(value) === null;
}

export function isValidLoginPassword(value: string): boolean {
  return validateLoginPassword(value) === null;
}

export function classifyServerValidationMessage(
  messages: readonly string[] | undefined,
): "tooLong" | "tooShort" | "required" | "invalidChars" | "other" {
  const raw = messages?.[0]?.toLowerCase() ?? "";
  if (
    /too long|at most|max(?:imum)?|cannot exceed|exceed|72 bytes/i.test(raw)
  ) {
    return "tooLong";
  }
  if (/too short|at least|min(?:imum)?/i.test(raw)) {
    return "tooShort";
  }
  if (/required|cannot be empty|must not be empty/i.test(raw)) {
    return "required";
  }
  if (
    /only (?:contain )?letters|contain only letters|letters, spaces|line break|control character|invalid characters|unsupported characters/i.test(
      raw,
    )
  ) {
    return "invalidChars";
  }
  return "other";
}
