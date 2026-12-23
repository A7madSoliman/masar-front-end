// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { it, vi, expect, afterEach } from "vitest";
import en from "../../../../messages/en.json";
import { Gateway } from "./gateway";
const auth = en.auth;
const l = en.deferred.booking.journey;
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function setup() {
  vi.useFakeTimers();
  const access = vi.fn();
  render(
    <Gateway authLabels={auth} labels={l} back={vi.fn()} onAccess={access} />,
  );
  return access;
}
const fill = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
afterEach(() => {
  vi.useRealTimers();
});
it("allows retry after simulated failure and signs in without verification", async () => {
  const access = setup();
  const status = screen.getByRole("status");
  expect(status).toHaveAttribute("aria-live", "polite");
  expect(status).toHaveAttribute("aria-atomic", "true");
  expect(status).toBeEmptyDOMElement();
  click(l.login);
  expect(document.getElementById("username")).toHaveFocus();
  fill("username", "error@example.com");
  click(l.login);
  expect(document.getElementById("password")).toHaveFocus();
  fill("password", "test-only");
  click(auth.show);
  expect(document.getElementById("password")).toHaveAttribute("type", "text");
  click(auth.hide);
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
  const first = document.getElementById("otp-1")!;
  expect(first).toHaveFocus();
  expect(screen.getAllByRole("textbox")).toHaveLength(6);
  expect(screen.queryByRole("dialog")).toBeNull();
  const resend = screen.getByRole("button", { name: auth.resend });
  expect(resend).toBeDisabled();
  expect(screen.getByText("01:00")).toBeVisible();
  for (const [index, digit] of Array.from("123455").entries())
    fill("otp-" + (index + 1), digit);
  click(auth.verify);
  expect(screen.getByText(auth.invalidCode)).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(60000));
  expect(screen.getByText(auth.expired)).toBeVisible();
  expect(screen.getByRole("button", { name: auth.verify })).toBeDisabled();
  expect(access).not.toHaveBeenCalled();
  expect(resend).toBeEnabled();
  fireEvent.click(resend);
  expect(resend).toBeDisabled();
  expect(screen.getByText("01:00")).toBeVisible();
  fireEvent.paste(document.getElementById("otp-1")!, {
    clipboardData: { getData: () => "123456" },
  });
  click(auth.verify);
  await act(() => vi.advanceTimersByTimeAsync(310));
  expect(access).toHaveBeenCalledExactlyOnceWith({
    kind: "customer",
    email: "test@example.com",
  });
});

it.each([
  [auth.google, "demo@example.com"],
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
    for (const name of [l.register, auth.google, l.guest, l.back, l.login]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      fireEvent.click(button);
    }
    fireEvent.submit(screen.getByRole("group").closest("form")!);
    expect(access).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(310));
    expect(access).toHaveBeenCalledExactlyOnceWith({ kind: "customer", email });
    expect(document.getElementById("otp-1")).toBeNull();
  },
);

it("returns from verification to edit the email without retaining the password or granting access", async () => {
  const access = setup();
  click(l.register);
  fill("username", "test@example.com");
  fill("password", "test-only");
  click(l.register);
  await act(() => vi.advanceTimersByTimeAsync(310));
  click(l.back);
  expect(document.getElementById("username")).toHaveFocus();
  expect(document.getElementById("username")).toHaveValue("test@example.com");
  expect(document.getElementById("password")).toHaveValue("");
  expect(access).not.toHaveBeenCalled();
});
