import { validEmail, type Customer } from "@/features/auth";
import { validateFullName } from "@/lib/validation/fields";
import { validatePhoneNumber } from "@/lib/validation/phone";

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

function nameIssueKey(value: string) {
  const issue = validateFullName(value, { required: true });
  if (issue === "required") return "required" as const;
  if (issue === "tooShort") return "badName" as const;
  if (issue === "tooLong") return "nameTooLong" as const;
  if (issue === "invalidChars") return "nameInvalidChars" as const;
  return false as const;
}

function phoneIssueKey(value: string) {
  const result = validatePhoneNumber(value, { required: true });
  if (result.ok) return false as const;
  return result.error === "required"
    ? ("phoneRequired" as const)
    : ("badPhone" as const);
}

export function issues(d: Details) {
  return {
    name: nameIssueKey(d.name),
    phone: phoneIssueKey(d.phone),
    email: !validEmail(d.email) && ("badEmail" as const),
    passengerName: d.other && nameIssueKey(d.passengerName),
    passengerPhone: d.other && phoneIssueKey(d.passengerPhone),
    flight:
      d.airport &&
      !!d.flight.trim() &&
      !/^[a-z0-9]{2,3} ?\d{1,4}[a-z]?$/i.test(d.flight.trim()) &&
      ("badFlight" as const),
  } as const;
}
