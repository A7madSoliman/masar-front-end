export type Access = { kind: "guest" } | { kind: "customer"; email: string };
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
export function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
function validPhone(value: string) {
  return (
    /^\+?[0-9 ()-]+$/.test(value.trim()) &&
    /^\d{6,15}$/.test(value.replace(/\D/g, ""))
  );
}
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
// Illustrative local fixtures only. No password is sent or retained.
export async function simulateAccess(email: string) {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return email.toLowerCase() !== "error@example.com";
}
export function checkCode(code: string, deadline: number) {
  if (Date.now() >= deadline) return "expired";
  return code === "123456" ? null : "invalidCode";
}
