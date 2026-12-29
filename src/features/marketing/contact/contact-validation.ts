import { INQUIRY_COUNTRY_CODE_REGEX } from "@/lib/api/inquiries";
import { validateFullName } from "@/lib/validation/fields";
import {
  formatPhoneError,
  validatePhoneNumber,
  type PhoneErrorMessages,
} from "@/lib/validation/phone";

export const MIN_INQUIRY_MESSAGE_LENGTH = 10;
export const MAX_INQUIRY_MESSAGE_LENGTH = 2000;
export const MAX_INQUIRY_EMAIL_LENGTH = 254;

export const CANONICAL_E164_REGEX = /^\+[1-9]\d{7,14}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const UNSUPPORTED_NAME_CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const UNSUPPORTED_MESSAGE_CONTROL_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export type InquiryNameError =
  "required" | "tooShort" | "tooLong" | "invalidChars";

export type InquiryMessageError = "tooShort" | "tooLong" | "invalidChars";

export interface ContactFieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}

export interface ContactValidationLabels {
  nameRequired: string;
  nameTooShort: string;
  nameTooLong: string;
  nameInvalidChars: string;
  emailInvalid: string;
  phoneRequired: string;
  phoneInvalid: string;
  phoneInvalidForCountry: string;
  messageRequired: string;
  messageTooLong: string;
  messageInvalid: string;
}

export interface ValidatedContactPayload {
  fullName: string;
  email: string;
  phone: string;
  countryCode?: string;
  message: string;
}

export type ContactFormValidationResult =
  | { ok: true; data: ValidatedContactPayload }
  | { ok: false; errors: ContactFieldErrors };

export function normalizeInquiryMessage(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

export function countUnicodeCodePoints(value: string): number {
  return [...value].length;
}

export function validateInquiryName(value: string): InquiryNameError | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "required";
  }
  if (UNSUPPORTED_NAME_CONTROL_CHARS.test(trimmed)) {
    return "invalidChars";
  }
  return validateFullName(trimmed, { required: true });
}

export function isValidInquiryEmail(
  value: string,
  browserTypeMismatch = false,
): boolean {
  const trimmed = value.trim();
  return (
    !browserTypeMismatch &&
    trimmed.length > 0 &&
    trimmed.length <= MAX_INQUIRY_EMAIL_LENGTH &&
    EMAIL_PATTERN.test(trimmed)
  );
}

export function validateInquiryMessage(
  value: string,
): InquiryMessageError | null {
  const normalized = normalizeInquiryMessage(value);
  if (UNSUPPORTED_MESSAGE_CONTROL_CHARS.test(normalized)) {
    return "invalidChars";
  }
  const codePointLength = countUnicodeCodePoints(normalized);
  if (codePointLength < MIN_INQUIRY_MESSAGE_LENGTH) {
    return "tooShort";
  }
  if (codePointLength > MAX_INQUIRY_MESSAGE_LENGTH) {
    return "tooLong";
  }
  return null;
}

export function validateContactFormInput(
  input: {
    name: string;
    email: string;
    emailTypeMismatch?: boolean;
    countryCode: string;
    phone: string;
    message: string;
  },
  labels: ContactValidationLabels,
): ContactFormValidationResult {
  const errors: ContactFieldErrors = {};

  const nameIssue = validateInquiryName(input.name);
  if (nameIssue === "required") errors.name = labels.nameRequired;
  else if (nameIssue === "tooShort") errors.name = labels.nameTooShort;
  else if (nameIssue === "tooLong") errors.name = labels.nameTooLong;
  else if (nameIssue === "invalidChars") errors.name = labels.nameInvalidChars;

  if (!isValidInquiryEmail(input.email, input.emailTypeMismatch)) {
    errors.email = labels.emailInvalid;
  }

  const phoneMessages: PhoneErrorMessages = {
    required: labels.phoneRequired,
    invalid: labels.phoneInvalid,
    invalidForCountry: labels.phoneInvalidForCountry,
  };
  const phoneResult = validatePhoneNumber(input.phone, {
    countryCode: input.countryCode,
    required: true,
  });
  let normalizedPhone = "";
  let normalizedCountryCode: string | undefined;

  if (!phoneResult.ok) {
    errors.phone = formatPhoneError(phoneResult, phoneMessages);
  } else if (!CANONICAL_E164_REGEX.test(phoneResult.e164)) {
    errors.phone = labels.phoneInvalid;
  } else {
    normalizedPhone = phoneResult.e164;
    normalizedCountryCode = INQUIRY_COUNTRY_CODE_REGEX.test(
      phoneResult.countryCode,
    )
      ? phoneResult.countryCode
      : undefined;
  }

  const messageIssue = validateInquiryMessage(input.message);
  if (messageIssue === "tooShort") errors.message = labels.messageRequired;
  else if (messageIssue === "tooLong") errors.message = labels.messageTooLong;
  else if (messageIssue === "invalidChars") {
    errors.message = labels.messageInvalid;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      fullName: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: normalizedPhone,
      ...(normalizedCountryCode ? { countryCode: normalizedCountryCode } : {}),
      message: normalizeInquiryMessage(input.message),
    },
  };
}
