import type { AppMessages } from "@/lib/i18n/messages";
import { isValidLoginPassword } from "@/lib/validation/fields";
import { isValidPhoneNumber } from "@/lib/validation/phone";

export type AuthLabels = AppMessages["auth"];
export type Customer = {
  kind: "customer";
  email: string;
  fullName?: string;
  phone?: string | null;
};
export const OTP_SECONDS = 60;

export function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
export function validPhone(value: string, countryCode?: string) {
  return isValidPhoneNumber(value, countryCode);
}
export function validPassword(value: string) {
  return isValidLoginPassword(value);
}
export function passwordsMatch(password: string, confirmation: string) {
  return password === confirmation;
}

// Legacy simulation helpers retained only for unmigrated /booking Gateway
// until FE-INT-02 connects booking to BE-003/BE-004.
// Only an illustrative identity crosses this boundary. Never pass credentials.
export async function simulateAccess(
  operation: "google" | "register" | "login",
  email = "",
): Promise<Customer | null> {
  const address = operation === "google" ? "demo@example.com" : email.trim();
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (!validEmail(address) || address.toLowerCase() === "error@example.com")
    return null;
  return { kind: "customer", email: address };
}

export async function simulateRecoveryRequest(email: string): Promise<boolean> {
  const address = email.trim();
  await new Promise((resolve) => setTimeout(resolve, 300));
  return validEmail(address) && address.toLowerCase() !== "error@example.com";
}

export async function simulatePasswordReset(): Promise<boolean> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return true;
}

export function checkCode(code: string, deadline: number) {
  if (Date.now() >= deadline) return "expired";
  return code === "123456" ? null : "invalidCode";
}
