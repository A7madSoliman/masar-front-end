import { validEmail, type Customer } from "@/features/auth";
import { validateFullName } from "@/lib/validation/fields";
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  splitInternationalPhone,
  validatePhoneNumber,
} from "@/lib/validation/phone";

export type Access = { kind: "guest" } | Customer;
export type Details = {
  name: string;
  phone: string;
  email: string;
  other: boolean;
  passengerName: string;
  passengerPhone: string;
  airport: boolean;
  flight: string;
};
export const emptyDetails: Details = {
  name: "",
  phone: "",
  email: "",
  other: false,
  passengerName: "",
  passengerPhone: "",
  airport: false,
  flight: "",
};

export interface CustomerContactLocks {
  emailLocked: boolean;
  nameLocked: boolean;
  phoneLocked: boolean;
  lockedEmail?: string;
  lockedName?: string;
  lockedPhone?: string;
}

/**
 * Resolves which booking contact fields are safely locked to the signed-in
 * customer account. Email is always locked; name and phone are locked only
 * when the account stores a non-empty valid value so Google Sign-In or
 * phone-less accounts can never hit a checkout dead-end.
 */
export function resolveCustomerContactLocks(
  access?: Access,
): CustomerContactLocks {
  if (access?.kind !== "customer") {
    return {
      emailLocked: false,
      nameLocked: false,
      phoneLocked: false,
    };
  }

  const rawName = access.fullName?.trim() ?? "";
  const nameLocked =
    rawName.length > 0 &&
    validateFullName(rawName, { required: true }) === null;

  const rawPhone = access.phone?.trim() ?? "";
  const phoneResult = rawPhone
    ? validatePhoneNumber(rawPhone, {
        countryCode: splitInternationalPhone(rawPhone).countryCode,
        required: true,
      })
    : null;
  const phoneLocked = Boolean(phoneResult?.ok);

  return {
    emailLocked: true,
    nameLocked,
    phoneLocked,
    lockedEmail: access.email,
    ...(nameLocked ? { lockedName: rawName } : {}),
    ...(phoneLocked && phoneResult?.ok
      ? { lockedPhone: phoneResult.e164 }
      : {}),
  };
}

/**
 * Enforces all locked signed-in customer contact fields onto a `Details`
 * snapshot so locked values cannot be tampered with or left stale.
 */
export function applyLockedCustomerDetails(
  details: Details,
  access?: Access,
): Details {
  const locks = resolveCustomerContactLocks(access);
  if (!locks.emailLocked && !locks.nameLocked && !locks.phoneLocked) {
    return details;
  }
  return {
    ...details,
    ...(locks.emailLocked && locks.lockedEmail !== undefined
      ? { email: locks.lockedEmail }
      : {}),
    ...(locks.nameLocked && locks.lockedName !== undefined
      ? { name: locks.lockedName }
      : {}),
    ...(locks.phoneLocked && locks.lockedPhone !== undefined
      ? { phone: locks.lockedPhone }
      : {}),
  };
}

function nameIssueKey(value: string) {
  const issue = validateFullName(value, { required: true });
  if (issue === "required") return "required" as const;
  if (issue === "tooShort") return "badName" as const;
  if (issue === "tooLong") return "nameTooLong" as const;
  if (issue === "invalidChars") return "nameInvalidChars" as const;
  return false as const;
}

function phoneIssueKey(
  value: string,
  countryCode = DEFAULT_PHONE_COUNTRY_CODE,
) {
  const result = validatePhoneNumber(value, { countryCode, required: true });
  if (result.ok) return false as const;
  return result.error === "required"
    ? ("phoneRequired" as const)
    : ("badPhone" as const);
}

export function issues(
  d: Details,
  countryCodes?: { phone?: string; passengerPhone?: string },
) {
  return {
    name: nameIssueKey(d.name),
    phone: phoneIssueKey(d.phone, countryCodes?.phone),
    email: !validEmail(d.email) && ("badEmail" as const),
    passengerName: d.other && nameIssueKey(d.passengerName),
    passengerPhone:
      d.other && phoneIssueKey(d.passengerPhone, countryCodes?.passengerPhone),
    flight:
      d.airport &&
      !!d.flight.trim() &&
      !/^[a-z0-9]{2,3} ?\d{1,4}[a-z]?$/i.test(d.flight.trim()) &&
      ("badFlight" as const),
  } as const;
}
