// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { it, vi, expect, afterEach } from "vitest";
import en from "../../../messages/en.json";
import { Gateway } from "./gateway";
const l = en.deferred.booking.journey;
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function setup() {
  vi.useFakeTimers();
  const access = vi.fn();
  render(<Gateway labels={l} back={vi.fn()} onAccess={access} />);
  return access;
}
const fill = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
afterEach(() => {
  vi.useRealTimers();
});
it("allows retry after simulated failure and signs in without verification", async () => {
  const access = setup();
  click(l.login);
  expect(document.getElementById("username")).toHaveFocus();
  fill("username", "error@example.com");
  click(l.login);
  expect(document.getElementById("password")).toHaveFocus();
  fill("password", "test-only");
  click(l.show);
  expect(document.getElementById("password")).toHaveAttribute("type", "text");
  click(l.hide);
  click(l.login);
  expect(screen.getByText(l.busy)).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(310));
  expect(document.getElementById("username")).toHaveFocus();
  expect(screen.getByText(l.failed)).toBeVisible();
  fill("username", "test@example.com");
  click(l.login);
  await act(() => vi.advanceTimersByTimeAsync(310));
  expect(access).toHaveBeenCalledWith({
    kind: "customer",
    email: "test@example.com",
  });
});
it("requires verification for registration and supports expiry and resend", async () => {
  const access = setup();
  click(l.register);
  fill("username", "test@example.com");
  fill("password", "test-only");
  click(l.register);
  await act(() => vi.advanceTimersByTimeAsync(310));
  fill("otp", "123455");
  click(l.verify);
  expect(screen.getByText(l.invalidCode)).toBeVisible();
  act(() => vi.advanceTimersByTime(60000));
  expect(screen.getByText(l.expired)).toBeVisible();
  expect(access).not.toHaveBeenCalled();
  click(l.resend);
  fill("otp", "123456");
  click(l.verify);
  expect(access).toHaveBeenCalledTimes(1);
  click(l.back);
  expect(document.getElementById("username")).toHaveFocus();
});

it.each([
  [l.google, "demo@example.com"],
  [l.login, "test@example.com"],
])(
  "locks the submitted %s operation until it completes",
  async (action, email) => {
    const access = setup();
    expect(screen.getByText(l.signInSection)).toBeVisible();
    expect(screen.getByText(l.guestSection)).toBeVisible();
    fill("username", "test@example.com");
    fill("password", "test-only");
    click(action);
    for (const name of [l.register, l.google, l.guest, l.back, l.login]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      fireEvent.click(button);
    }
    fireEvent.submit(screen.getByRole("group").closest("form")!);
    expect(access).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(310));
    expect(access).toHaveBeenCalledExactlyOnceWith({ kind: "customer", email });
    expect(document.getElementById("otp")).toBeNull();
  },
);

it("disables resend during the OTP cooldown, shows remaining seconds, and re-enables at zero", async () => {
  const access = setup();
  click(l.register);
  fill("username", "test@example.com");
  fill("password", "test-only");
  click(l.register);
  await act(() => vi.advanceTimersByTimeAsync(310));

  const resendButton = (seconds: number) =>
    screen.getByRole("button", {
      name: l.resendIn.replace("{seconds}", String(seconds)),
    });
  expect(resendButton(60)).toBeDisabled();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(resendButton(55)).toBeDisabled();

  await act(() => vi.advanceTimersByTimeAsync(55000));
  const enabledResend = screen.getByRole("button", { name: l.resend });
  expect(enabledResend).toBeEnabled();
  fireEvent.click(enabledResend);
  expect(resendButton(60)).toBeDisabled();

  fill("otp", "123456");
  click(l.verify);
  expect(access).toHaveBeenCalledExactlyOnceWith({
    kind: "customer",
    email: "test@example.com",
  });
});
