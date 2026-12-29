export interface PhoneCountryRule {
  readonly code: string;
  readonly localDigits: number;
  readonly stripLeadingZero: boolean;
  readonly exampleLocal: string;
}

export const DEFAULT_PHONE_COUNTRY_CODE = "+20";
export const MAX_PHONE_RAW_LENGTH = 32;
export const MIN_INTERNATIONAL_PHONE_DIGITS = 8;
export const MAX_INTERNATIONAL_PHONE_DIGITS = 15;

export const SUPPORTED_PHONE_COUNTRIES: readonly PhoneCountryRule[] = [
  {
    code: "+20",
    localDigits: 10,
    stripLeadingZero: true,
    exampleLocal: "100 123 4567",
  },
  {
    code: "+966",
    localDigits: 9,
    stripLeadingZero: true,
    exampleLocal: "50 123 4567",
  },
  {
    code: "+971",
    localDigits: 9,
    stripLeadingZero: true,
    exampleLocal: "50 123 4567",
  },
  {
    code: "+965",
    localDigits: 8,
    stripLeadingZero: false,
    exampleLocal: "5012 3456",
  },
  {
    code: "+974",
    localDigits: 8,
    stripLeadingZero: false,
    exampleLocal: "5012 3456",
  },
  {
    code: "+973",
    localDigits: 8,
    stripLeadingZero: false,
    exampleLocal: "3612 3456",
  },
  {
    code: "+968",
    localDigits: 8,
    stripLeadingZero: false,
    exampleLocal: "9123 4567",
  },
  {
    code: "+962",
    localDigits: 9,
    stripLeadingZero: true,
    exampleLocal: "79 123 4567",
  },
  {
    code: "+33",
    localDigits: 9,
    stripLeadingZero: true,
    exampleLocal: "6 12 34 56 78",
  },
  {
    code: "+44",
    localDigits: 10,
    stripLeadingZero: true,
    exampleLocal: "7700 900123",
  },
  {
    code: "+1",
    localDigits: 10,
    stripLeadingZero: false,
    exampleLocal: "202 555 0148",
  },
] as const;

const COUNTRIES_BY_PREFIX_LENGTH: readonly PhoneCountryRule[] = [
  ...SUPPORTED_PHONE_COUNTRIES,
].sort((a, b) => b.code.length - a.code.length);

const COUNTRY_BY_CODE = new Map<string, PhoneCountryRule>(
  SUPPORTED_PHONE_COUNTRIES.map((country) => [country.code, country]),
);

const ALLOWED_PHONE_CHARS = /^\+?[\d\s().-]+$/;

export type PhoneValidationErrorCode =
  "required" | "invalidChars" | "invalidLength" | "tooLong";

export type PhoneValidationResult =
  | {
      ok: true;
      e164: string;
      normalizedLocal: string;
      countryCode: string;
    }
  | {
      ok: false;
      error: PhoneValidationErrorCode;
      expectedDigits?: number;
      countryCode?: string;
    };

/**
 * Converts Arabic-Indic (٠-٩) and Persian/Eastern Arabic-Indic (۰-۹) digits
 * into ASCII digits (0-9) while preserving separators and leading `+`.
 */
export function normalizePhoneDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (char) => {
    const code = char.charCodeAt(0);
    const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - base);
  });
}

export function getPhoneCountryRule(
  countryCode: string | undefined,
): PhoneCountryRule | undefined {
  if (!countryCode) return undefined;
  return COUNTRY_BY_CODE.get(countryCode.trim());
}

export function findPhoneCountryByPrefix(
  value: string,
): PhoneCountryRule | undefined {
  const normalized = normalizePhoneDigits(value).trim();
  if (!normalized.startsWith("+")) return undefined;
  const compact = `+${normalized.slice(1).replace(/\D/g, "")}`;
  return COUNTRIES_BY_PREFIX_LENGTH.find((country) =>
    compact.startsWith(country.code),
  );
}

/**
 * Splits a saved international phone string into a country code and local number.
 * Unlisted prefixes are preserved dynamically so existing user records are never lost.
 */
export function splitInternationalPhone(
  value: string,
  defaultCode = DEFAULT_PHONE_COUNTRY_CODE,
): { countryCode: string; localNumber: string } {
  const trimmed = value.trim();
  if (!trimmed) {
    return { countryCode: defaultCode, localNumber: "" };
  }

  const normalized = normalizePhoneDigits(trimmed);
  if (!normalized.startsWith("+")) {
    return { countryCode: defaultCode, localNumber: trimmed };
  }

  const matched = findPhoneCountryByPrefix(normalized);
  if (matched) {
    const remainder = trimmed.slice(matched.code.length).trim();
    return { countryCode: matched.code, localNumber: remainder };
  }

  const spacedCustom = /^(\+\d{1,3})\s+(.+)$/.exec(normalized);
  if (spacedCustom) {
    const prefix = spacedCustom[1]!;
    const remainder = trimmed.slice(prefix.length).trim();
    return { countryCode: prefix, localNumber: remainder };
  }

  // Compact unrecognized international number (e.g. "+4915123456789"):
  // preserve full digits under "+" so re-combining is lossless.
  return { countryCode: "+", localNumber: trimmed.slice(1).trim() };
}

/**
 * Combines a selected dial code and local input cleanly without doubling a
 * pasted `+` or `00` international prefix (including Arabic-Indic/Persian digits).
 * Returns `""` when the local input is blank.
 */
export function combinePhoneValue(
  countryCode: string,
  localNumber: string,
): string {
  const trimmed = localNumber.trim();
  if (!trimmed) {
    return "";
  }
  const normalized = normalizePhoneDigits(trimmed);
  if (normalized.startsWith("+")) {
    return normalized;
  }
  if (/^00\s*\d/.test(normalized)) {
    return `+${normalized.slice(2).trimStart()}`;
  }
  return `${countryCode}${trimmed}`;
}

function validateWithCountryRule(
  rawLocalDigits: string,
  rule: PhoneCountryRule,
): PhoneValidationResult {
  const localDigits =
    rule.stripLeadingZero && rawLocalDigits.startsWith("0")
      ? rawLocalDigits.slice(1)
      : rawLocalDigits;

  const countryDigits = rule.code.slice(1);
  if (
    countryDigits.length + localDigits.length >
    MAX_INTERNATIONAL_PHONE_DIGITS
  ) {
    return {
      ok: false,
      error: "tooLong",
      expectedDigits: rule.localDigits,
      countryCode: rule.code,
    };
  }

  if (localDigits.length !== rule.localDigits) {
    return {
      ok: false,
      error: "invalidLength",
      expectedDigits: rule.localDigits,
      countryCode: rule.code,
    };
  }

  return {
    ok: true,
    e164: `${rule.code}${localDigits}`,
    normalizedLocal: localDigits,
    countryCode: rule.code,
  };
}

/**
 * Validates and normalizes phone input with country-aware local digit bounds,
 * Arabic-Indic digit normalization, pasted duplicate-prefix handling, graceful
 * trunk-zero stripping, and an 8-15 digit international fallback.
 */
export function validatePhoneNumber(
  rawValue: string,
  options: { countryCode?: string; required?: boolean } = {},
): PhoneValidationResult {
  const { countryCode, required = true } = options;
  const trimmed = normalizePhoneDigits(rawValue).trim();

  if (!trimmed) {
    if (required) {
      return { ok: false, error: "required", countryCode };
    }
    return {
      ok: true,
      e164: "",
      normalizedLocal: "",
      countryCode: countryCode ?? DEFAULT_PHONE_COUNTRY_CODE,
    };
  }

  if (trimmed.length > MAX_PHONE_RAW_LENGTH) {
    return { ok: false, error: "tooLong", countryCode };
  }

  if (!ALLOWED_PHONE_CHARS.test(trimmed)) {
    return { ok: false, error: "invalidChars", countryCode };
  }

  const allDigits = trimmed.replace(/\D/g, "");
  if (!allDigits) {
    return { ok: false, error: "invalidChars", countryCode };
  }

  // Case 1: User pasted a full international number starting with `+`
  if (trimmed.startsWith("+")) {
    const matched = findPhoneCountryByPrefix(trimmed);
    if (matched) {
      const localDigits = allDigits.slice(matched.code.length - 1);
      return validateWithCountryRule(localDigits, matched);
    }
    if (allDigits.length > MAX_INTERNATIONAL_PHONE_DIGITS) {
      return { ok: false, error: "tooLong" };
    }
    if (allDigits.length < MIN_INTERNATIONAL_PHONE_DIGITS) {
      return { ok: false, error: "invalidLength" };
    }
    return {
      ok: true,
      e164: `+${allDigits}`,
      normalizedLocal: allDigits,
      countryCode: "+",
    };
  }

  // Case 2: Validating with an explicit country code selector
  if (countryCode) {
    const normalizedCode = countryCode.trim();
    if (normalizedCode === "+") {
      if (allDigits.length > MAX_INTERNATIONAL_PHONE_DIGITS) {
        return { ok: false, error: "tooLong", countryCode: "+" };
      }
      if (allDigits.length < MIN_INTERNATIONAL_PHONE_DIGITS) {
        return { ok: false, error: "invalidLength", countryCode: "+" };
      }
      return {
        ok: true,
        e164: `+${allDigits}`,
        normalizedLocal: allDigits,
        countryCode: "+",
      };
    }

    const codeDigits = normalizedCode.replace(/\D/g, "");
    let localDigits = allDigits;

    // Gracefully strip pasted `00<countryCode>` prefix (e.g. 00201001234567)
    if (
      codeDigits.length > 0 &&
      localDigits.startsWith(`00${codeDigits}`) &&
      localDigits.length > codeDigits.length + 2
    ) {
      localDigits = localDigits.slice(codeDigits.length + 2);
    }

    const rule = getPhoneCountryRule(normalizedCode);
    if (rule) {
      return validateWithCountryRule(localDigits, rule);
    }

    // Dynamic unlisted saved dial prefix (e.g. "+49") -> ITU-T E.164 8-15 total digits
    const totalDigits = codeDigits.length + localDigits.length;
    if (totalDigits > MAX_INTERNATIONAL_PHONE_DIGITS) {
      return { ok: false, error: "tooLong", countryCode: normalizedCode };
    }
    if (totalDigits < MIN_INTERNATIONAL_PHONE_DIGITS) {
      return { ok: false, error: "invalidLength", countryCode: normalizedCode };
    }
    return {
      ok: true,
      e164: `${normalizedCode}${localDigits}`,
      normalizedLocal: localDigits,
      countryCode: normalizedCode,
    };
  }

  // Case 3: Standalone national/international string without selector
  if (allDigits.length > MAX_INTERNATIONAL_PHONE_DIGITS) {
    return { ok: false, error: "tooLong" };
  }
  if (allDigits.length < MIN_INTERNATIONAL_PHONE_DIGITS) {
    return { ok: false, error: "invalidLength" };
  }
  return {
    ok: true,
    e164: allDigits,
    normalizedLocal: allDigits,
    countryCode: "",
  };
}

export function isValidPhoneNumber(
  value: string,
  countryCode?: string,
): boolean {
  return validatePhoneNumber(value, { countryCode, required: true }).ok;
}

export interface PhoneErrorMessages {
  required: string;
  invalid: string;
  invalidForCountry: string;
  tooLong?: string;
}

/**
 * Formats a localized contextual phone validation error from a failed result.
 */
export function formatPhoneError(
  result: Extract<PhoneValidationResult, { ok: false }>,
  messages: PhoneErrorMessages,
): string {
  if (result.error === "required") {
    return messages.required;
  }
  if (result.error === "tooLong" && messages.tooLong) {
    return messages.tooLong;
  }
  if (result.error === "invalidLength" && result.expectedDigits !== undefined) {
    return messages.invalidForCountry.replace(
      "{digits}",
      String(result.expectedDigits),
    );
  }
  return messages.invalid;
}
