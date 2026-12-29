import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import {
  isAbortError,
  mapInquiryApiError,
  type ContactApiErrorLabels,
} from "./contact-errors";

const LABELS: ContactApiErrorLabels = {
  validation: {
    nameRequired: "Name required",
    nameTooShort: "Name too short",
    nameTooLong: "Name too long",
    nameInvalidChars: "Name invalid chars",
    emailInvalid: "Email invalid",
    phoneRequired: "Phone required",
    phoneInvalid: "Phone invalid",
    phoneInvalidForCountry: "Phone needs {digits} digits",
    messageRequired: "Message min 10",
    messageTooLong: "Message max 2000",
    messageInvalid: "Message invalid chars",
  },
  errors: {
    rateLimited: "Too many requests",
    serviceUnavailable: "Service temporarily busy",
    networkError: "Network unreachable",
    generic: "Generic inquiry error",
  },
};

describe("contact-errors (BE-007 mapping)", () => {
  it("detects AbortError across DOMException and Error instances", () => {
    expect(isAbortError(new DOMException("Aborted", "AbortError"))).toBe(true);
    const err = new Error("Aborted");
    err.name = "AbortError";
    expect(isAbortError(err)).toBe(true);
    expect(isAbortError(new Error("Other"))).toBe(false);
  });

  it("maps 400 VALIDATION_ERROR fields onto localized form inputs via classifyServerValidationMessage", () => {
    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: ["Full name must be at most 80 characters"],
            email: ["Invalid email address"],
            countryCode: ["Country code must be in +<digits> format"],
            message: ["Message must be at most 2000 characters"],
          },
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: {
        name: LABELS.validation.nameTooLong,
        email: LABELS.validation.emailInvalid,
        phone: LABELS.validation.phoneInvalid,
        message: LABELS.validation.messageTooLong,
      },
      formError: null,
    });

    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: [
              "Full name cannot contain line breaks or control characters",
            ],
            message: ["Message contains unsupported control characters"],
          },
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: {
        name: LABELS.validation.nameInvalidChars,
        message: LABELS.validation.messageInvalid,
      },
      formError: null,
    });

    // Unrecognized fields (e.g. topic/locale) degrade to generic localized error
    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Raw backend text",
          fieldErrors: { topic: ["Invalid enum value"] },
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: LABELS.errors.generic,
    });
  });

  it("maps 413, 429, 503 INQUIRY_REFERENCE_EXHAUSTED, NETWORK_ERROR, and unknown errors cleanly", () => {
    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 413,
          code: "PAYLOAD_TOO_LARGE",
          message: "Payload too large",
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: { message: LABELS.validation.messageTooLong },
      formError: null,
    });

    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests from this IP",
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: LABELS.errors.rateLimited,
    });

    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 503,
          code: "INQUIRY_REFERENCE_EXHAUSTED",
          message: "Unable to generate a unique inquiry reference",
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: LABELS.errors.serviceUnavailable,
    });

    expect(
      mapInquiryApiError(
        new ApiClientError({
          statusCode: 0,
          code: "NETWORK_ERROR",
          message: "Unable to reach the server",
          isNetworkError: true,
        }),
        LABELS,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: LABELS.errors.networkError,
    });

    expect(mapInquiryApiError(new Error("Raw error"), LABELS)).toEqual({
      fieldErrors: {},
      formError: LABELS.errors.generic,
    });
  });
});
