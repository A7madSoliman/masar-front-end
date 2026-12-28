import { validEmail, validPhone, type Customer } from "@/features/auth";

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
export function issues(d: Details) {
  const nameTrimmed = d.name.trim();
  const passengerNameTrimmed = d.passengerName.trim();
  return {
    name: !nameTrimmed ? "required" : nameTrimmed.length < 2 && "badName",
    phone: !validPhone(d.phone) && "badPhone",
    email: !validEmail(d.email) && "badEmail",
    passengerName:
      d.other &&
      (!passengerNameTrimmed
        ? "required"
        : passengerNameTrimmed.length < 2 && "badName"),
    passengerPhone: d.other && !validPhone(d.passengerPhone) && "badPhone",
    flight:
      d.airport &&
      !!d.flight.trim() &&
      !/^[a-z0-9]{2,3} ?\d{1,4}[a-z]?$/i.test(d.flight.trim()) &&
      "badFlight",
  } as const;
}
