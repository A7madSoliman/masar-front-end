import { describe, expect, it } from "vitest";
import {
  buildProfileUpdatePayload,
  validatePasswordChange,
  validateProfileUpdate,
} from "./profile";

describe("personal profile validation and payload helpers", () => {
  it("validates trimmed full name and treats phone as optional", () => {
    expect(validateProfileUpdate({ fullName: "", phone: "" })).toEqual({
      fullName: "fullNameRequired",
    });
    expect(validateProfileUpdate({ fullName: "   ", phone: "   " })).toEqual({
      fullName: "fullNameRequired",
    });
    expect(
      validateProfileUpdate({ fullName: "Ab", phone: "1001234567" }),
    ).toEqual({ fullName: "fullNameTooShort" });
    expect(
      validateProfileUpdate({ fullName: "A".repeat(81), phone: "" }),
    ).toEqual({ fullName: "fullNameTooLong" });
    expect(
      validateProfileUpdate({ fullName: "Nour Hassan", phone: "1".repeat(33) }),
    ).toEqual({ phone: "phoneTooLong" });
    expect(
      validateProfileUpdate({ fullName: "Nour Hassan", phone: "abc" }),
    ).toEqual({ phone: "phoneInvalid" });
    expect(
      validateProfileUpdate({ fullName: "Nour Hassan", phone: "123456" }),
    ).toEqual({ phone: "phoneInvalid" });
    expect(
      validateProfileUpdate({ fullName: "Nour Hassan", phone: "" }),
    ).toEqual({});
    expect(
      validateProfileUpdate({
        fullName: "Nour Hassan",
        phone: "+20 100 123 4567",
      }),
    ).toEqual({});
    expect(
      validateProfileUpdate({
        fullName: "Nour Hassan",
        phone: "01001234567",
        countryCode: "+20",
      }),
    ).toEqual({});
  });

  it("rejects code and special symbols in the full name while allowing accented and hyphenated names", () => {
    expect(
      validateProfileUpdate({
        fullName: "<script>alert(1)</script>",
        phone: "",
      }),
    ).toEqual({ fullName: "fullNameInvalidChars" });
    expect(validateProfileUpdate({ fullName: "Nour123", phone: "" })).toEqual({
      fullName: "fullNameInvalidChars",
    });
    expect(
      validateProfileUpdate({ fullName: "Nour_Hassan", phone: "" }),
    ).toEqual({ fullName: "fullNameInvalidChars" });

    for (const fullName of [
      "Jean-Marc Dubois",
      "Élodie Lefèvre",
      "O’Connor",
      "علي حسن",
    ]) {
      expect(validateProfileUpdate({ fullName, phone: "" }), fullName).toEqual(
        {},
      );
    }
  });

  it("builds PATCH payloads cleanly for phone-less users and explicit phone clearing", () => {
    // Phone-less user updating fullName only -> omit phone
    expect(
      buildProfileUpdatePayload(
        { phone: null },
        { fullName: "  Nour Hassan  ", phone: "" },
      ),
    ).toEqual({ fullName: "Nour Hassan" });

    // User with saved phone clearing the field -> explicit phone: null
    expect(
      buildProfileUpdatePayload(
        { phone: "+201001234567" },
        { fullName: "Nour Hassan", phone: "   " },
      ),
    ).toEqual({ fullName: "Nour Hassan", phone: null });

    // User providing a valid phone -> trimmed phone
    expect(
      buildProfileUpdatePayload(
        { phone: null },
        { fullName: "  Nour Hassan ", phone: " +20 100 123 4567 " },
      ),
    ).toEqual({ fullName: "Nour Hassan", phone: "+20 100 123 4567" });
  });
});

describe("password change validation (BE-002 / BE-005 parity)", () => {
  it("requires current password and a strong new password with letters and numbers", () => {
    expect(
      validatePasswordChange({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }),
    ).toEqual({
      currentPassword: "currentRequired",
      newPassword: "newRequired",
    });

    expect(
      validatePasswordChange({
        currentPassword: "OldPassword1!",
        newPassword: "short",
        confirmPassword: "short",
      }),
    ).toEqual({ newPassword: "newTooShort" });

    // Letters-only password fails BE-005 strongPasswordSchema
    expect(
      validatePasswordChange({
        currentPassword: "OldPassword1!",
        newPassword: "lettersonly",
        confirmPassword: "lettersonly",
      }),
    ).toEqual({ newPassword: "newTooShort" });
  });

  it("rejects identical new password and mismatched confirmation", () => {
    expect(
      validatePasswordChange({
        currentPassword: "OldPassword1!",
        newPassword: "OldPassword1!",
        confirmPassword: "OldPassword1!",
      }),
    ).toEqual({ newPassword: "newSameAsCurrent" });

    expect(
      validatePasswordChange({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2!",
        confirmPassword: "DifferentPassword2!",
      }),
    ).toEqual({ confirmPassword: "confirmMismatch" });

    expect(
      validatePasswordChange({
        currentPassword: "A1".repeat(37),
        newPassword: "B2".repeat(37),
        confirmPassword: "B2".repeat(37),
      }),
    ).toEqual({
      currentPassword: "currentTooLong",
      newPassword: "newTooLong",
    });

    expect(
      validatePasswordChange({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2!",
        confirmPassword: "NewPassword2!",
      }),
    ).toEqual({});
  });
});
