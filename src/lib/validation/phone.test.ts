import { describe, expect, it } from "vitest";
import {
  SUPPORTED_PHONE_COUNTRIES,
  combinePhoneValue,
  formatPhoneError,
  normalizePhoneDigits,
  splitInternationalPhone,
  validatePhoneNumber,
} from "./phone";

describe("country-aware phone validation and E.164 normalization", () => {
  it("supports all 11 regional and international dial codes", () => {
    expect(SUPPORTED_PHONE_COUNTRIES.map((item) => item.code)).toEqual([
      "+20",
      "+966",
      "+971",
      "+965",
      "+974",
      "+973",
      "+968",
      "+962",
      "+33",
      "+44",
      "+1",
    ]);
  });

  it("validates Egypt (+20) with 10 local digits, leading-0 handling, Arabic-Indic digits, and pasted prefix", () => {
    expect(validatePhoneNumber("100 123 4567", { countryCode: "+20" })).toEqual(
      {
        ok: true,
        e164: "+201001234567",
        normalizedLocal: "1001234567",
        countryCode: "+20",
      },
    );

    // Graceful leading 0 stripping for 01xxxxxxxxx
    expect(validatePhoneNumber("01001234567", { countryCode: "+20" })).toEqual({
      ok: true,
      e164: "+201001234567",
      normalizedLocal: "1001234567",
      countryCode: "+20",
    });

    // Arabic-Indic and Persian digits
    expect(normalizePhoneDigits("٠١٠٠ ١٢٣ ٤٥٦٧")).toBe("0100 123 4567");
    expect(
      validatePhoneNumber("٠١٠٠ ١٢٣ ٤٥٦٧", { countryCode: "+20" }),
    ).toEqual({
      ok: true,
      e164: "+201001234567",
      normalizedLocal: "1001234567",
      countryCode: "+20",
    });

    // Pasted full E.164 or 0020 prefix
    expect(
      validatePhoneNumber("+201001234567", { countryCode: "+20" }),
    ).toEqual({
      ok: true,
      e164: "+201001234567",
      normalizedLocal: "1001234567",
      countryCode: "+20",
    });
    expect(
      validatePhoneNumber("00201001234567", { countryCode: "+20" }),
    ).toEqual({
      ok: true,
      e164: "+201001234567",
      normalizedLocal: "1001234567",
      countryCode: "+20",
    });

    // Rejects unrealistic short lengths and double leading zeros
    for (const bad of ["12345", "123456", "100123456", "001001234567"]) {
      expect(validatePhoneNumber(bad, { countryCode: "+20" })).toEqual({
        ok: false,
        error: "invalidLength",
        expectedDigits: 10,
        countryCode: "+20",
      });
    }
  });

  it("validates Gulf, Levant, France, UK, and North America rules accurately", () => {
    // KSA (+966): 9 digits, strip leading 0
    expect(validatePhoneNumber("0501234567", { countryCode: "+966" })).toEqual({
      ok: true,
      e164: "+966501234567",
      normalizedLocal: "501234567",
      countryCode: "+966",
    });

    // UAE (+971): 9 digits, strip leading 0
    expect(validatePhoneNumber("501234567", { countryCode: "+971" })).toEqual({
      ok: true,
      e164: "+971501234567",
      normalizedLocal: "501234567",
      countryCode: "+971",
    });

    // Kuwait (+965) & Qatar (+974): 8 digits, no leading-0 strip
    expect(validatePhoneNumber("50123456", { countryCode: "+965" })).toEqual({
      ok: true,
      e164: "+96550123456",
      normalizedLocal: "50123456",
      countryCode: "+965",
    });
    expect(validatePhoneNumber("50123456", { countryCode: "+974" })).toEqual({
      ok: true,
      e164: "+97450123456",
      normalizedLocal: "50123456",
      countryCode: "+974",
    });

    // Bahrain (+973): 8 digits, no leading-0 strip
    expect(validatePhoneNumber("36123456", { countryCode: "+973" })).toEqual({
      ok: true,
      e164: "+97336123456",
      normalizedLocal: "36123456",
      countryCode: "+973",
    });
    expect(validatePhoneNumber("036123456", { countryCode: "+973" })).toEqual({
      ok: false,
      error: "invalidLength",
      expectedDigits: 8,
      countryCode: "+973",
    });

    // Oman (+968): 8 digits, no leading-0 strip
    expect(validatePhoneNumber("91234567", { countryCode: "+968" })).toEqual({
      ok: true,
      e164: "+96891234567",
      normalizedLocal: "91234567",
      countryCode: "+968",
    });
    expect(validatePhoneNumber("091234567", { countryCode: "+968" })).toEqual({
      ok: false,
      error: "invalidLength",
      expectedDigits: 8,
      countryCode: "+968",
    });

    // Jordan (+962): 9 digits, strip leading 0
    expect(validatePhoneNumber("0791234567", { countryCode: "+962" })).toEqual({
      ok: true,
      e164: "+962791234567",
      normalizedLocal: "791234567",
      countryCode: "+962",
    });
    expect(validatePhoneNumber("791234567", { countryCode: "+962" })).toEqual({
      ok: true,
      e164: "+962791234567",
      normalizedLocal: "791234567",
      countryCode: "+962",
    });

    // France (+33): 9 digits, strip leading 0
    expect(
      validatePhoneNumber("06 12 34 56 78", { countryCode: "+33" }),
    ).toEqual({
      ok: true,
      e164: "+33612345678",
      normalizedLocal: "612345678",
      countryCode: "+33",
    });
    expect(validatePhoneNumber("1009876543", { countryCode: "+33" })).toEqual({
      ok: false,
      error: "invalidLength",
      expectedDigits: 9,
      countryCode: "+33",
    });

    // UK (+44): 10 digits, strip leading 0; US (+1): 10 digits, no leading-0 strip
    expect(validatePhoneNumber("07700900123", { countryCode: "+44" })).toEqual({
      ok: true,
      e164: "+447700900123",
      normalizedLocal: "7700900123",
      countryCode: "+44",
    });
    expect(validatePhoneNumber("2025550148", { countryCode: "+1" })).toEqual({
      ok: true,
      e164: "+12025550148",
      normalizedLocal: "2025550148",
      countryCode: "+1",
    });
  });

  it("handles international 8-15 fallback, unlisted saved prefixes, optional mode, and error formatting", () => {
    expect(validatePhoneNumber("+4915123456789")).toEqual({
      ok: true,
      e164: "+4915123456789",
      normalizedLocal: "4915123456789",
      countryCode: "+",
    });
    expect(validatePhoneNumber("+4912345")).toEqual({
      ok: false,
      error: "invalidLength",
    });
    expect(validatePhoneNumber("", { required: false })).toEqual({
      ok: true,
      e164: "",
      normalizedLocal: "",
      countryCode: "+20",
    });
    expect(validatePhoneNumber("abcde", { countryCode: "+20" })).toEqual({
      ok: false,
      error: "invalidChars",
      countryCode: "+20",
    });

    expect(splitInternationalPhone("+20 100 123 4567")).toEqual({
      countryCode: "+20",
      localNumber: "0100 123 4567",
    });
    expect(splitInternationalPhone("+201000000000")).toEqual({
      countryCode: "+20",
      localNumber: "01000000000",
    });
    expect(splitInternationalPhone("+2001000000000")).toEqual({
      countryCode: "+20",
      localNumber: "01000000000",
    });
    expect(splitInternationalPhone("+20100")).toEqual({
      countryCode: "+20",
      localNumber: "100",
    });
    expect(splitInternationalPhone("+33612345678")).toEqual({
      countryCode: "+33",
      localNumber: "612345678",
    });
    expect(splitInternationalPhone("+97336123456")).toEqual({
      countryCode: "+973",
      localNumber: "36123456",
    });
    expect(splitInternationalPhone("+49 15123456789")).toEqual({
      countryCode: "+49",
      localNumber: "15123456789",
    });
    expect(splitInternationalPhone("+4915123456789")).toEqual({
      countryCode: "+",
      localNumber: "4915123456789",
    });
    expect(combinePhoneValue("+20", "")).toBe("");
    expect(combinePhoneValue("+20", "+33612345678")).toBe("+33612345678");
    expect(combinePhoneValue("+20", "1001234567")).toBe("+201001234567");
    expect(combinePhoneValue("+20", "00201001234567")).toBe("+201001234567");
    expect(combinePhoneValue("+20", "00966501234567")).toBe("+966501234567");
    expect(combinePhoneValue("+20", "٠٠٢٠١٠٠١٢٣٤٥٦٧")).toBe("+201001234567");
    expect(combinePhoneValue("+20", "00 20 100 123 4567")).toBe(
      "+20 100 123 4567",
    );

    const invalidEgypt = validatePhoneNumber("12345", { countryCode: "+20" });
    expect(invalidEgypt.ok).toBe(false);
    if (!invalidEgypt.ok) {
      expect(
        formatPhoneError(invalidEgypt, {
          required: "Required",
          invalid: "Invalid",
          invalidForCountry: "Enter {digits} digits",
        }),
      ).toBe("Enter 10 digits");
    }
  });
});
