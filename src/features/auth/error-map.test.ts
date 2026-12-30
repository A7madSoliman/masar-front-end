import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import { ApiClientError } from "@/lib/api/client";
import {
  mapAuthError,
  validStrongPassword,
  withinPasswordByteLimit,
} from "./error-map";
import { validPassword } from "./simulation";

const labels = en.auth;

describe("auth error-map and UTF-8 password byte limits", () => {
  it("maps GOOGLE_ACCOUNT_CONFLICT and INVALID_GOOGLE_TOKEN distinctly without misleading 401/409 fallbacks", () => {
    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 409,
          code: "GOOGLE_ACCOUNT_CONFLICT",
          message: "Conflict",
        }),
        labels,
      ),
    ).toBe(labels.errors.googleAccountConflict);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 401,
          code: "INVALID_GOOGLE_TOKEN",
          message: "Invalid token",
        }),
        labels,
      ),
    ).toBe(labels.errors.invalidGoogleToken);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 401,
          code: "UNKNOWN_UNAUTHORIZED",
          message: "Nope",
        }),
        labels,
      ),
    ).toBe(labels.errors.generic);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 503,
          code: "EMAIL_DELIVERY_UNAVAILABLE",
          message: "Unable to send email right now. Please try again shortly.",
        }),
        labels,
      ),
    ).toBe(labels.errors.emailDeliveryUnavailable);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          fieldErrors: { idToken: ["Google ID token is required"] },
        }),
        labels,
      ),
    ).toBe(labels.errors.invalidGoogleToken);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 500,
          code: "USER_LOAD_FAILED",
          message: "Failed to load user account",
        }),
        labels,
      ),
    ).toBe(labels.errors.generic);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 403,
          code: "DEMO_ACCOUNT_RESTRICTED",
          message: "Restricted in demo",
        }),
        labels,
      ),
    ).toBe(labels.errors.demoAccountRestricted);

    expect(
      mapAuthError(
        new ApiClientError({
          statusCode: 409,
          code: "UNKNOWN_CONFLICT",
          message: "Nope",
        }),
        labels,
      ),
    ).toBe(labels.errors.generic);
  });

  it("enforces the 72 UTF-8 byte bcrypt ceiling for multibyte Arabic and emoji passwords", () => {
    // 35 Arabic chars = 70 bytes + "a1" (2 bytes) = 72 bytes (valid)
    const exact72 = `${"ب".repeat(35)}a1`;
    expect(new TextEncoder().encode(exact72).length).toBe(72);
    expect(withinPasswordByteLimit(exact72)).toBe(true);
    expect(validStrongPassword(exact72)).toBe(true);
    expect(validPassword(exact72)).toBe(true);

    // 36 Arabic chars = 72 bytes + "a1" (2 bytes) = 74 bytes (invalid despite length 38)
    const over72Arabic = `${"ب".repeat(36)}a1`;
    expect(over72Arabic.length).toBe(38);
    expect(new TextEncoder().encode(over72Arabic).length).toBe(74);
    expect(withinPasswordByteLimit(over72Arabic)).toBe(false);
    expect(validStrongPassword(over72Arabic)).toBe(false);
    expect(validPassword(over72Arabic)).toBe(false);

    // 18 emojis (4 bytes each = 72 bytes) + "a1" = 74 bytes
    const over72Emoji = `${"😀".repeat(18)}a1`;
    expect(validStrongPassword(over72Emoji)).toBe(false);
    expect(validPassword(over72Emoji)).toBe(false);
  });
});
