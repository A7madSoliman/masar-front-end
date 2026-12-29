import { afterEach, expect, it, vi } from "vitest";
import {
  checkCode,
  OTP_SECONDS,
  passwordsMatch,
  simulateAccess,
  simulatePasswordReset,
  simulateRecoveryRequest,
  validEmail,
  validPassword,
  validPhone,
} from "./simulation";

afterEach(() => {
  vi.useRealTimers();
});

it("validates email and formatted phone numbers at the digit limits", () => {
  expect(validEmail("user@example.com")).toBe(true);
  for (const value of ["", "a@b", "ab.com", "a b@example.com"])
    expect(validEmail(value)).toBe(false);
  for (const value of ["12345678", "+20 (100) 123-4567", "123456789012345"])
    expect(validPhone(value)).toBe(true);
  for (const value of ["", "12345", "1234567", "1234567890123456", "12345678x"])
    expect(validPhone(value)).toBe(false);
});

it("counts trimmed password characters and requires an exact confirmation", () => {
  expect(validPassword(" 1234567 ")).toBe(false);
  expect(validPassword("12345678")).toBe(true);
  expect(passwordsMatch("test-only", "test-only")).toBe(true);
  expect(passwordsMatch("test-only", "Test-only")).toBe(false);
  expect(passwordsMatch("test-only", "test-only ")).toBe(false);
});

it("delays customer and failure fixtures by 300 ms", async () => {
  vi.useFakeTimers();
  const email = "user@example.com";
  const customer = { kind: "customer", email };
  const settled = vi.fn();
  const requests = [
    simulateAccess("google"),
    simulateAccess("register", email),
    simulateAccess("login", email),
    simulateAccess("register", "error@example.com"),
    simulateAccess("login", "error@example.com"),
  ];
  for (const request of requests) void request.then(settled);
  await vi.advanceTimersByTimeAsync(299);
  expect(settled).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(settled).toHaveBeenCalledTimes(requests.length);
  expect(await Promise.all(requests)).toEqual([
    { kind: "customer", email: "demo@example.com" },
    customer,
    customer,
    null,
    null,
  ]);
});

it("rejects even the correct code at the exact expiry boundary", () => {
  vi.useFakeTimers();
  expect(OTP_SECONDS).toBe(60);
  const deadline = Date.now() + OTP_SECONDS * 1000;
  vi.advanceTimersByTime(59999);
  expect(checkCode("123455", deadline)).toBe("invalidCode");
  expect(checkCode("123456", deadline)).toBeNull();
  vi.advanceTimersByTime(1);
  expect(checkCode("123456", deadline)).toBe("expired");
});

it("delays password recovery request and reset simulations by 300 ms", async () => {
  vi.useFakeTimers();
  const settled = vi.fn();
  const requests = [
    simulateRecoveryRequest("user@example.com"),
    simulateRecoveryRequest("error@example.com"),
    simulateRecoveryRequest("not-an-email"),
    simulatePasswordReset(),
  ];
  for (const request of requests) void request.then(settled);
  await vi.advanceTimersByTimeAsync(299);
  expect(settled).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(settled).toHaveBeenCalledTimes(requests.length);
  expect(await Promise.all(requests)).toEqual([true, false, false, true]);
});
