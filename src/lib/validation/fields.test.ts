import { describe, expect, it } from "vitest";
import {
  MAX_FULL_NAME_LENGTH,
  MAX_PASSWORD_UTF8_BYTES,
  MIN_FULL_NAME_LENGTH,
  PERSON_NAME_PATTERN,
  classifyServerValidationMessage,
  normalizePersonName,
  validateFullName,
  validateLoginPassword,
  validateStrongPassword,
  withinPasswordByteLimit,
} from "./fields";

describe("shared full name validation (3-80 chars)", () => {
  it("enforces required, min 3, and max 80 bounds", () => {
    expect(MIN_FULL_NAME_LENGTH).toBe(3);
    expect(MAX_FULL_NAME_LENGTH).toBe(80);

    expect(validateFullName("")).toBe("required");
    expect(validateFullName("   ")).toBe("required");
    expect(validateFullName("", { required: false })).toBeNull();
    expect(validateFullName("   ", { required: false })).toBeNull();

    expect(validateFullName("Ab")).toBe("tooShort");
    expect(validateFullName("أب")).toBe("tooShort");
    expect(validateFullName("Ab", { required: false })).toBe("tooShort");

    expect(validateFullName("Ali")).toBeNull();
    expect(validateFullName("علي")).toBeNull();
    expect(validateFullName("A".repeat(80))).toBeNull();
    expect(validateFullName("A".repeat(81))).toBe("tooLong");
    expect(validateFullName("A".repeat(81), { required: false })).toBe(
      "tooLong",
    );
  });

  it("enforces the backend person-name character allowlist with NFC normalization", () => {
    const validNames = [
      "Ali Hassan",
      "علي حسن",
      "Élodie Lefèvre",
      "Jean-Marc Dubois",
      "O’Connor",
      "Nour El-Din",
    ];
    const invalidNames = [
      "<script>alert(1)</script>",
      "Nadia <script>alert(1)</script>",
      "Ali123",
      "Ali_Hassan",
      "Ali😀",
      "Ali.Hassan",
      "Ali@Hassan",
      "'Ali",
      "Ali'",
      "Ali--Hassan",
      "Ali- Hassan",
    ];

    for (const name of validNames) {
      expect(validateFullName(name), name).toBeNull();
    }
    for (const name of invalidNames) {
      expect(validateFullName(name), name).toBe("invalidChars");
    }

    // Decomposed accented input normalizes to NFC and remains valid.
    expect(validateFullName("E\u0301lodie")).toBeNull();
    expect(normalizePersonName("E\u0301lodie")).toBe("Élodie");
  });

  it("mirrors the final BE-012 Arabic/Latin BMP letter and combining-mark allowlist with the u flag", () => {
    expect(PERSON_NAME_PATTERN.flags).toBe("u");

    const rejectedNames = [
      "Ａli Hassan", // Fullwidth Latin
      "𞸀𞸁𞸂", // Arabic Mathematical Alphabetic Symbols
      "ﭐﭑﭒ", // Arabic Presentation Forms
      "Aʰi", // Modifier letter
      "ªbc", // Feminine ordinal indicator
      "AliºHassan", // Masculine ordinal indicator
      "Ali×Hassan", // Multiplication sign lookalike
      "Ali÷Hassan", // Division sign lookalike
      "aिल", // Devanagari combining mark U+093F
      "Aliְְְ", // Hebrew combining mark U+05B0
      "٠١٢٣", // Arabic-Indic digits
      "Ali٠١",
      "۰۱۲", // Extended Arabic-Indic digits
      "أحـمد", // Tatweel
      "Ali،Hassan", // Arabic comma
      "Ali؛Hassan", // Arabic semicolon
      "Ali؟Hassan", // Arabic question mark
      "\u0301Ali", // Leading combining acute accent
      "\u064Eلي", // Leading Arabic fatha
      "李 Ali", // Han script
      "Иван Петров", // Cyrillic script
      "Αλέξανδρος", // Greek script
      "Ali\tHassan", // Tab control character
      "Ali\u00A0Hassan", // Non-breaking space separator
      "Ali  Hassan", // Repeated space separator
      "Ali - Hassan", // Space around hyphen
      "Ali--Hassan",
      "'Ali",
      "Ali'",
      "Ali-",
    ];

    for (const fullName of rejectedNames) {
      expect(PERSON_NAME_PATTERN.test(fullName), fullName).toBe(false);
      expect(validateFullName(fullName), fullName).toBe("invalidChars");
    }

    const acceptedNames = [
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      "abcdefghijklmnopqrstuvwxyz",
      "ÉÈÊËÀÂÄÇÎÏÔÖÙÛÜŸŒÆ",
      "éèêëàâäçîïôöùûüÿœæ",
      "ءآأؤإئةابتثجحخدذرزسشصضطظعغفقكلمنهوىي",
      "أَحْمَد",
      "Tarek El-Masry",
      "Salma El-Sayed",
      "Nour El-Din",
      "Jean-Marc Dubois",
      "Élodie Lefèvre",
      "O’Connor",
      "D'Artagnan",
    ];

    for (const fullName of acceptedNames) {
      expect(
        PERSON_NAME_PATTERN.test(normalizePersonName(fullName)),
        fullName,
      ).toBe(true);
      expect(validateFullName(fullName), fullName).toBeNull();
    }

    // Decomposed French accents normalize to NFC before matching the mark allowlist.
    expect(validateFullName("e\u0301lodie Lefèvre")).toBeNull();
  });
});

describe("shared password validation with silent 72-byte bcrypt ceiling", () => {
  it("returns contextual required, tooShort, weak, and tooLong codes", () => {
    expect(MAX_PASSWORD_UTF8_BYTES).toBe(72);

    expect(validateLoginPassword("")).toBe("required");
    expect(validateLoginPassword("   ")).toBe("required");
    expect(validateLoginPassword("1234567")).toBe("tooShort");
    expect(validateLoginPassword("12345678")).toBeNull();

    expect(validateStrongPassword("")).toBe("required");
    expect(validateStrongPassword("short1")).toBe("weak");
    expect(validateStrongPassword("lettersonly")).toBe("weak");
    expect(validateStrongPassword("12345678")).toBe("weak");
    expect(validateStrongPassword("Strong123")).toBeNull();

    // Exact 72 UTF-8 bytes with multibyte Arabic chars
    const exact72 = `${"ب".repeat(35)}a1`;
    expect(withinPasswordByteLimit(exact72)).toBe(true);
    expect(validateLoginPassword(exact72)).toBeNull();
    expect(validateStrongPassword(exact72)).toBeNull();

    // 74 UTF-8 bytes (38 JS code units)
    const over72Arabic = `${"ب".repeat(36)}a1`;
    expect(withinPasswordByteLimit(over72Arabic)).toBe(false);
    expect(validateLoginPassword(over72Arabic)).toBe("tooLong");
    expect(validateStrongPassword(over72Arabic)).toBe("tooLong");

    // 74 UTF-8 bytes with emoji
    const over72Emoji = `${"😀".repeat(18)}a1`;
    expect(validateLoginPassword(over72Emoji)).toBe("tooLong");
    expect(validateStrongPassword(over72Emoji)).toBe("tooLong");
  });

  it("classifies backend validation messages including legacy 72-byte strings", () => {
    expect(
      classifyServerValidationMessage(["Password must be at most 72 bytes"]),
    ).toBe("tooLong");
    expect(classifyServerValidationMessage(["Full name is too long"])).toBe(
      "tooLong",
    );
    expect(
      classifyServerValidationMessage(["Full name must be at least 3 chars"]),
    ).toBe("tooShort");
    expect(classifyServerValidationMessage(["Password is required"])).toBe(
      "required",
    );
    expect(
      classifyServerValidationMessage([
        "Full name can contain only letters, spaces, hyphens, and apostrophes",
      ]),
    ).toBe("invalidChars");
    expect(
      classifyServerValidationMessage([
        "Full name cannot contain line breaks or control characters",
      ]),
    ).toBe("invalidChars");
  });
});
