// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { Signup } from "./signup";
import { OtpVerificationPanel } from "./otp";

vi.mock("@/lib/i18n/navigation", () => ({ Link: "a" }));

const labels = en.auth;
const password = "demo-only";
const button = (name: string) => screen.getByRole("button", { name });
const digit = (index: number) => document.getElementById("otp-" + index)!;
const advance = (ms = 310) => act(() => vi.advanceTimersByTimeAsync(ms));
function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}
function register(confirmation = password) {
  fill("email", "user@example.com");
  fill("phone", "1001234567");
  fill("password", password);
  fill("confirmPassword", confirmation);
  fireEvent.click(button(labels.create));
}
function paste(code: string) {
  fireEvent.paste(digit(1), { clipboardData: { getData: () => code } });
}

// jsdom lacks the native dialog methods. Playwright exercises browser Escape handling.
beforeEach(() => {
  vi.useFakeTimers();
  HTMLDialogElement.prototype.showModal = function () {
    expect(this.querySelector("#otp-title")).toHaveTextContent(
      labels.verificationTitle,
    );
    expect(this.querySelector("input,button")).toHaveAttribute("id", "otp-1");
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

it("renders the Figma-aligned header and updated field copy without a caption", () => {
  render(<Signup labels={labels} />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.welcome);
  expect(heading).toHaveTextContent(labels.welcomeLead);
  expect(screen.getByText(labels.description)).toBeVisible();
  expect(document.getElementById("phone")).toHaveAttribute(
    "placeholder",
    labels.phonePlaceholder,
  );
  expect(document.getElementById("password")).toHaveAttribute(
    "placeholder",
    labels.passwordPlaceholder,
  );
  expect(screen.queryByText(/Simulation only/i)).toBeNull();
  const email = document.getElementById("email")!;
  expect(email).toHaveAttribute("aria-required", "true");
  expect(document.querySelector('label[for="email"]')).toHaveTextContent(
    labels.email,
  );
  expect(document.querySelector('label[for="email"]')).not.toHaveTextContent(
    "*",
  );
});

it("blocks mismatched passwords and lets the user inspect the password", async () => {
  render(<Signup labels={labels} />);
  register("different");
  await advance();
  expect(screen.getByText(labels.mismatch)).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
  const toggles = screen.getAllByRole("button", { name: labels.show });
  expect(toggles).toHaveLength(2);
  fireEvent.click(toggles[0]!);
  expect(document.getElementById("password")).toHaveAttribute("type", "text");
  expect(document.getElementById("confirmPassword")).toHaveAttribute(
    "type",
    "password",
  );
  fireEvent.click(button(labels.hide));
  expect(document.getElementById("password")).toHaveAttribute(
    "type",
    "password",
  );
});

it("opens a branded modal and allows editing the email after dismissal", async () => {
  render(<Signup labels={labels} />);
  register();
  expect(button(labels.google)).toBeDisabled();
  await advance();
  const dialog = screen.getByRole("dialog", { name: labels.verificationTitle });
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(within(dialog).getByText(labels.brand)).toBeVisible();
  expect(digit(1)).toHaveFocus();
  fireEvent.click(button(labels.close));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByDisplayValue("user@example.com")).toBeEnabled();
  register();
  await advance();
  const reopened = screen.getByRole("dialog") as HTMLDialogElement;
  act(() => {
    if (reopened.dispatchEvent(new Event("cancel", { cancelable: true })))
      reopened.close();
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByDisplayValue("user@example.com")).toBeEnabled();
});

it("locks both actions during Google access and succeeds without verification", async () => {
  render(<Signup labels={labels} />);
  const create = button(labels.create);
  const google = button(labels.google);
  fireEvent.click(google);
  expect(create).toBeDisabled();
  expect(google).toBeDisabled();
  await advance();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText(labels.success)).toBeVisible();
  expect(screen.getByRole("link", { name: labels.account })).toHaveAttribute(
    "href",
    "/account",
  );
});

it("advances through six labeled LTR inputs and supports keyboard navigation and paste", () => {
  render(
    <OtpVerificationPanel
      labels={labels}
      surface="light"
      onVerified={vi.fn()}
    />,
  );
  const group = screen.getByRole("group", { name: labels.code });
  expect(group).toHaveAttribute("dir", "ltr");
  expect(group.querySelectorAll("input")).toHaveLength(6);
  expect(screen.getByText(labels.subtitle)).toBeVisible();
  for (let i = 1; i <= 6; i++) {
    expect(digit(i)).toHaveAccessibleName(
      labels.digit.replace("{index}", String(i)),
    );
    expect(digit(i)).toHaveFocus();
    fill("otp-" + i, "9");
  }
  fireEvent.keyDown(digit(6), { key: "ArrowLeft" });
  expect(digit(5)).toHaveFocus();
  fireEvent.keyDown(digit(5), { key: "ArrowRight" });
  expect(digit(6)).toHaveFocus();
  fill("otp-6", "");
  fireEvent.keyDown(digit(6), { key: "Backspace" });
  expect(digit(5)).toHaveFocus();
  paste("123456");
  for (let i = 1; i <= 6; i++) expect(digit(i)).toHaveValue(String(i));
});

it("rejects incorrect codes, expires, then permits a fresh attempt after resend", async () => {
  const verified = vi.fn();
  render(
    <OtpVerificationPanel
      labels={labels}
      surface="dark"
      onVerified={verified}
    />,
  );
  expect(screen.queryByText(labels.brand)).toBeNull();
  expect(screen.getByText("01:00")).toBeVisible();
  expect(button(labels.resend)).toBeDisabled();
  paste("123455");
  fireEvent.click(button(labels.verify));
  await advance(1000);
  expect(screen.getByRole("alert")).toHaveTextContent(labels.invalidCode);
  await advance(58000);
  expect(screen.getByText("00:01")).toBeVisible();
  expect(button(labels.resend)).toBeDisabled();
  await advance(1000);
  expect(screen.getByText("00:00")).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent(labels.expired);
  expect(button(labels.verify)).toBeDisabled();
  expect(verified).not.toHaveBeenCalled();
  expect(button(labels.resend)).toBeEnabled();
  fireEvent.click(button(labels.resend));
  expect(screen.getByRole("status")).toHaveTextContent(labels.resent);
  expect(digit(1)).toHaveFocus();
  for (let i = 1; i <= 6; i++) expect(digit(i)).toHaveValue("");
  expect(button(labels.resend)).toBeDisabled();
  expect(screen.getByText("01:00")).toBeVisible();
  paste("123456");
  fireEvent.click(button(labels.verify));
  await advance();
  expect(verified).toHaveBeenCalledTimes(1);
});
