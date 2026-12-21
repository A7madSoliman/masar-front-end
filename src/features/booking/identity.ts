import {
  validEmail,
  validPhone,
  type Customer,
} from "@/features/auth/simulation";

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
  return {
    name: !d.name.trim() && "required",
    phone: !validPhone(d.phone) && "badPhone",
    email: !validEmail(d.email) && "badEmail",
    passengerName: d.other && !d.passengerName.trim() && "required",
    passengerPhone: d.other && !validPhone(d.passengerPhone) && "badPhone",
    flight:
      d.airport &&
      !!d.flight.trim() &&
      !/^[a-z0-9]{2,3} ?\d{1,4}[a-z]?$/i.test(d.flight.trim()) &&
      "badFlight",
  } as const;
}
