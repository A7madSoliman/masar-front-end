import { ApiClientError } from "@/lib/api/client";
import { classifyServerValidationMessage } from "@/lib/validation/fields";
import type {
  ContactFieldErrors,
  ContactValidationLabels,
} from "./contact-validation";

export interface ContactApiErrorLabels {
  validation: ContactValidationLabels;
  errors: {
    rateLimited: string;
    serviceUnavailable: string;
    networkError: string;
    generic: string;
  };
}

export interface MappedInquiryApiError {
  fieldErrors: ContactFieldErrors;
  formError: string | null;
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function mapServerFieldMessage(
  rawKey: string,
  messages: readonly string[],
  validation: ContactValidationLabels,
): { field: keyof ContactFieldErrors; message: string } | null {
  const kind = classifyServerValidationMessage(messages);
  const raw = messages[0]?.toLowerCase() ?? "";

  switch (rawKey) {
    case "fullName": {
      if (kind === "required") {
        return { field: "name", message: validation.nameRequired };
      }
      if (kind === "tooLong") {
        return { field: "name", message: validation.nameTooLong };
      }
      if (kind === "tooShort") {
        return { field: "name", message: validation.nameTooShort };
      }
      if (
        kind === "invalidChars" ||
        /line break|control character/i.test(raw)
      ) {
        return { field: "name", message: validation.nameInvalidChars };
      }
      return { field: "name", message: validation.nameTooShort };
    }
    case "email":
      return { field: "email", message: validation.emailInvalid };
    case "phone":
    case "countryCode":
      return {
        field: "phone",
        message:
          kind === "required"
            ? validation.phoneRequired
            : validation.phoneInvalid,
      };
    case "message": {
      if (kind === "tooLong") {
        return { field: "message", message: validation.messageTooLong };
      }
      if (kind === "tooShort" || kind === "required") {
        return { field: "message", message: validation.messageRequired };
      }
      if (/control character/i.test(raw)) {
        return { field: "message", message: validation.messageInvalid };
      }
      return { field: "message", message: validation.messageRequired };
    }
    default:
      return null;
  }
}

/**
 * Maps `POST /api/v1/inquiries` failures into localized field or form errors
 * without ever rendering raw English backend messages.
 */
export function mapInquiryApiError(
  error: unknown,
  labels: ContactApiErrorLabels,
): MappedInquiryApiError {
  if (!(error instanceof ApiClientError)) {
    return { fieldErrors: {}, formError: labels.errors.generic };
  }

  if (error.code === "NETWORK_ERROR" || error.isNetworkError) {
    return { fieldErrors: {}, formError: labels.errors.networkError };
  }

  if (error.code === "RATE_LIMIT_EXCEEDED" || error.statusCode === 429) {
    return { fieldErrors: {}, formError: labels.errors.rateLimited };
  }

  if (
    error.code === "INQUIRY_REFERENCE_EXHAUSTED" ||
    error.statusCode === 503
  ) {
    return { fieldErrors: {}, formError: labels.errors.serviceUnavailable };
  }

  if (error.code === "PAYLOAD_TOO_LARGE" || error.statusCode === 413) {
    return {
      fieldErrors: { message: labels.validation.messageTooLong },
      formError: null,
    };
  }

  if (error.code === "VALIDATION_ERROR" && error.fieldErrors) {
    const fieldErrors: ContactFieldErrors = {};

    for (const [rawKey, messages] of Object.entries(error.fieldErrors)) {
      if (!messages || messages.length === 0) continue;
      const mapped = mapServerFieldMessage(rawKey, messages, labels.validation);
      if (mapped && !fieldErrors[mapped.field]) {
        fieldErrors[mapped.field] = mapped.message;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return { fieldErrors, formError: null };
    }
  }

  return { fieldErrors: {}, formError: labels.errors.generic };
}
