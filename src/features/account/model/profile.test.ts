import { describe, expect, it } from "vitest";
import {
  applyProfileUpdate,
  PERSONAL_PROFILE,
  validatePasswordChange,
  validateProfileUpdate,
} from "./profile";

describe("personal profile validation and update helpers", () => {
  it("describes the simulated Tarek El-Masry profile with read-only identity data", () => {
    expect(PERSONAL_PROFILE).toEqual({
      fullName: "Tarek El-Masry",
      phone: "+20 100 123 4567",
      email: "tarek.elmasry@example.com",
      emailVerified: true,
      signInMethods: [
        { id: "email-password", status: "active" },
        { id: "google", status: "preview" },
      ],
    });
    expect(PERSONAL_PROFILE.fullName).not.toBe("Nadia Rashed");
  });

  it("validates trimmed full name and phone requirements", () => {
    expect(validateProfileUpdate({ fullName: "", phone: "" })).toEqual({
      fullName: "fullNameRequired",
      phone: "phoneRequired",
    });
    expect(validateProfileUpdate({ fullName: "   ", phone: "   " })).toEqual({
      fullName: "fullNameRequired",
      phone: "phoneRequired",
    });
    expect(
      validateProfileUpdate({ fullName: "A", phone: "1001234567" }),
    ).toEqual({ fullName: "fullNameTooShort" });
    expect(
      validateProfileUpdate({ fullName: "Tarek El-Masry", phone: "abc" }),
    ).toEqual({ phone: "phoneInvalid" });
    expect(
      validateProfileUpdate({ fullName: "Tarek El-Masry", phone: "12345" }),
    ).toEqual({ phone: "phoneInvalid" });
    expect(
      validateProfileUpdate({
        fullName: "Tarek El-Masry",
        phone: "+20 100 123 4567",
      }),
    ).toEqual({});
    expect(
      validateProfileUpdate({ fullName: "Nour", phone: "1001234567" }),
    ).toEqual({});
  });

  it("applies trimmed updates without mutation and preserves read-only fields", () => {
    const updated = applyProfileUpdate(PERSONAL_PROFILE, {
      fullName: "  Nour Hassan  ",
      phone: "  1001234567  ",
    });

    expect(updated).toEqual({
      ...PERSONAL_PROFILE,
      fullName: "Nour Hassan",
      phone: "1001234567",
    });
    expect(updated).not.toBe(PERSONAL_PROFILE);
    expect(updated.signInMethods).toBe(PERSONAL_PROFILE.signInMethods);
    expect(PERSONAL_PROFILE.fullName).toBe("Tarek El-Masry");
    expect(updated.email).toBe("tarek.elmasry@example.com");
    expect(updated.emailVerified).toBe(true);
  });
});

describe("simulated password change validation", () => {
  it("requires the current password and a new password", () => {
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
        currentPassword: "   ",
        newPassword: "   ",
        confirmPassword: "   ",
      }),
    ).toEqual({
      currentPassword: "currentRequired",
      newPassword: "newRequired",
    });
  });

  it("enforces the minimum new password length", () => {
    expect(
      validatePasswordChange({
        currentPassword: "current-demo-only",
        newPassword: "short",
        confirmPassword: "short",
      }),
    ).toEqual({ newPassword: "newTooShort" });
  });

  it("requires the new password to differ from the current password", () => {
    expect(
      validatePasswordChange({
        currentPassword: "current-demo-only",
        newPassword: "current-demo-only",
        confirmPassword: "current-demo-only",
      }),
    ).toEqual({ newPassword: "newSameAsCurrent" });
    expect(
      validatePasswordChange({
        currentPassword: "current-demo-only",
        newPassword: "current-demo-only ",
        confirmPassword: "current-demo-only ",
      }),
    ).toEqual({ newPassword: "newSameAsCurrent" });
  });

  it("requires confirmation to match the new password", () => {
    expect(
      validatePasswordChange({
        currentPassword: "current-demo-only",
        newPassword: "new-demo-only",
        confirmPassword: "different-demo-only",
      }),
    ).toEqual({ confirmPassword: "confirmMismatch" });
    expect(
      validatePasswordChange({
        currentPassword: "current-demo-only",
        newPassword: "new-demo-only",
        confirmPassword: "new-demo-only",
      }),
    ).toEqual({});
  });
});
