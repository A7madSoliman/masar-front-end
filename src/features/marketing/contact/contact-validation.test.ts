import { describe, expect, it } from "vitest";
import {
  countUnicodeCodePoints,
  isValidInquiryEmail,
  MAX_INQUIRY_EMAIL_LENGTH,
  MAX_INQUIRY_MESSAGE_LENGTH,
  MIN_INQUIRY_MESSAGE_LENGTH,
  validateContactFormInput,
  validateInquiryMessage,
  validateInquiryName,
  type ContactValidationLabels,
} from "./contact-validation";

const LABELS: ContactValidationLabels = {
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
};

describe("contact-validation (BE-007 parity)", () => {
  it("validates full name bounds (3-80) and rejects CR/LF and ASCII control characters", () => {
    expect(validateInquiryName("   ")).toBe("required");
    expect(validateInquiryName("Ab")).toBe("tooShort");
    expect(validateInquiryName("A".repeat(81))).toBe("tooLong");
    expect(validateInquiryName("Salma\nMansour")).toBe("invalidChars");
    expect(validateInquiryName("Salma\r\nMansour")).toBe("invalidChars");
    expect(validateInquiryName("Salma\u0007Mansour")).toBe("invalidChars");
    expect(validateInquiryName("Salma Mansour")).toBeNull();
  });

  it("counts message length by Unicode code points (10-2000), normalizes CRLF, and rejects unsafe control chars", () => {
    expect(MIN_INQUIRY_MESSAGE_LENGTH).toBe(10);
    expect(MAX_INQUIRY_MESSAGE_LENGTH).toBe(2000);

    // 5 surrogate-pair emojis = 10 UTF-16 code units, but only 5 Unicode code points -> rejected
    expect("😀".repeat(5).length).toBe(10);
    expect(countUnicodeCodePoints("😀".repeat(5))).toBe(5);
    expect(validateInquiryMessage("😀".repeat(5))).toBe("tooShort");

    // 10 surrogate-pair emojis = 10 Unicode code points -> accepted
    expect(countUnicodeCodePoints("😀".repeat(10))).toBe(10);
    expect(validateInquiryMessage("😀".repeat(10))).toBeNull();

    // 2000 surrogate-pair emojis -> accepted; 2001 -> tooLong
    expect(validateInquiryMessage("😀".repeat(2000))).toBeNull();
    expect(validateInquiryMessage("😀".repeat(2001))).toBe("tooLong");

    // Multiline \r\n is normalized to \n and allowed
    expect(validateInquiryMessage("Line 1\r\nLine 2\r\nLine 3")).toBeNull();

    // Unsafe ASCII control characters are rejected
    expect(validateInquiryMessage("Valid message\u0000here")).toBe(
      "invalidChars",
    );
    expect(validateInquiryMessage("Valid message\u000Bhere")).toBe(
      "invalidChars",
    );
  });

  it("enforces email syntax and 254-character maximum", () => {
    const local = "a".repeat(240);
    const exact254 = `${local}@example.co.uk`;
    expect(exact254.length).toBe(MAX_INQUIRY_EMAIL_LENGTH);
    expect(isValidInquiryEmail(exact254)).toBe(true);
    expect(isValidInquiryEmail(`a${exact254}`)).toBe(false);
    expect(isValidInquiryEmail("valid@example.com", true)).toBe(false);
  });

  it("produces canonical E.164 phone, rejects +0... unlisted prefixes, and omits bare '+' countryCode", () => {
    // Rejects leading-zero E.164 like +0123456789 before hitting backend
    const leadingZero = validateContactFormInput(
      {
        name: "Salma Mansour",
        email: "salma@example.com",
        countryCode: "+20",
        phone: "+0123456789",
        message: "Corporate transfer inquiry from Cairo Airport.",
      },
      LABELS,
    );
    expect(leadingZero).toEqual({
      ok: false,
      errors: { phone: LABELS.phoneInvalid },
    });

    // Unlisted pasted +49 international number succeeds with countryCode omitted (never bare "+")
    const unlisted = validateContactFormInput(
      {
        name: "Salma Mansour",
        email: "Salma@Example.com",
        countryCode: "+20",
        phone: "+4915123456789",
        message: "Corporate transfer inquiry from Cairo Airport.",
      },
      LABELS,
    );
    expect(unlisted).toEqual({
      ok: true,
      data: {
        fullName: "Salma Mansour",
        email: "salma@example.com",
        phone: "+4915123456789",
        message: "Corporate transfer inquiry from Cairo Airport.",
      },
    });

    // Pasted +966 overrides stale +20 selector and preserves matching countryCode
    const pastedSupported = validateContactFormInput(
      {
        name: "Salma Mansour",
        email: "salma@example.com",
        countryCode: "+20",
        phone: "+966 50 123 4567",
        message: "Executive arrival pickup from Riyadh.",
      },
      LABELS,
    );
    expect(pastedSupported).toEqual({
      ok: true,
      data: {
        fullName: "Salma Mansour",
        email: "salma@example.com",
        phone: "+966501234567",
        countryCode: "+966",
        message: "Executive arrival pickup from Riyadh.",
      },
    });
  });
});
