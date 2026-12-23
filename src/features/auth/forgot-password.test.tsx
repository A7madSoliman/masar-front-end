// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { ForgotPassword } from "./forgot-password";

vi.mock("@/lib/i18n/navigation", () => ({ Link: "a" }));

const labels = en.auth;
const newPassword = "reset-demo-only";
const button = (name: string) => screen.getByRole("button", { name });
const digit = (index: number) => document.getElementById("otp-" + index)!;
const advance = (ms = 310) => act(() => vi.advanceTimersByTimeAsync(ms));

function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}

async function advanceToOtp(address = "user@example.com") {
  fill("email", address);
  fireEvent.click(button(labels.recovery.sendCode));
  await advance();
}

async function advanceToPasswordStep() {
  await advanceToOtp();
  fireEvent.paste(digit(1), { clipboardData: { getData: () => "123456" } });
  fireEvent.click(button(labels.verify));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("renders Figma-clean Step 1 email request without extra links or simulation caption", () => {
  render(<ForgotPassword labels={labels} />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.recovery.title);
  expect(screen.getByText(labels.recovery.subtitle)).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByText(/Simulation only/i)).toBeNull();

  const email = document.getElementById("email")!;
  expect(email).toHaveAttribute("type", "email");
  expect(email).toHaveAttribute("autocomplete", "email");
  expect(email).toHaveAttribute("spellcheck", "false");
  expect(email).toHaveAttribute("aria-required", "true");
  expect(email).toHaveAttribute("placeholder", labels.emailPlaceholder);
  expect(email).not.toHaveAttribute("name");
  expect(document.querySelector('label[for="email"]')).toHaveTextContent(
    labels.email,
  );
  expect(button(labels.recovery.sendCode)).toBeEnabled();
});

it("validates email inline, shows alert for error@example.com and retries into inline OTP", async () => {
  render(<ForgotPassword labels={labels} />);
  fireEvent.click(button(labels.recovery.sendCode));
  expect(screen.getByText(labels.badEmail)).toBeVisible();
  expect(document.getElementById("email")).toHaveFocus();

  fill("email", "error@example.com");
  fireEvent.click(button(labels.recovery.sendCode));
  expect(button(labels.busy)).toBeDisabled();
  expect(document.getElementById("email")).toBeDisabled();
  await advance();

  expect(screen.getByRole("alert")).toHaveTextContent(labels.failed);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.recovery.title,
  );
  expect(document.getElementById("email")).toHaveFocus();
  expect(screen.queryByRole("dialog")).toBeNull();

  fill("email", "user@example.com");
  fireEvent.click(button(labels.recovery.sendCode));
  await advance();

  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.verificationTitle,
  );
  expect(screen.getByText(labels.subtitle)).toBeVisible();
  expect(digit(1)).toHaveFocus();
});

it("verifies OTP inline with rejection, expiry and resend before advancing to Step 3", async () => {
  render(<ForgotPassword labels={labels} />);
  await advanceToOtp();

  const status = screen.getByRole("status");
  expect(status).toHaveAttribute("aria-live", "polite");
  expect(status).toHaveAttribute("aria-atomic", "true");
  expect(status).toBeEmptyDOMElement();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
  fireEvent.paste(digit(1), { clipboardData: { getData: () => "123455" } });
  fireEvent.click(button(labels.verify));
  expect(screen.getByRole("alert")).toHaveTextContent(labels.invalidCode);

  await advance(60000);
  expect(screen.getByRole("alert")).toHaveTextContent(labels.expired);
  expect(button(labels.verify)).toBeDisabled();
  expect(button(labels.resend)).toBeEnabled();

  fireEvent.click(button(labels.resend));
  expect(screen.getByRole("status")).toHaveTextContent(labels.resent);
  expect(digit(1)).toHaveFocus();

  fireEvent.paste(digit(1), { clipboardData: { getData: () => "123456" } });
  fireEvent.click(button(labels.verify));

  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.recovery.resetTitle);
  expect(heading).toHaveFocus();
  expect(screen.getByText(labels.recovery.resetSubtitle)).toBeVisible();
});

it("validates new password fields, supports visibility toggles and completes Step 4 cleanly", async () => {
  render(<ForgotPassword labels={labels} />);
  await advanceToPasswordStep();

  const password = document.getElementById("password")!;
  const confirm = document.getElementById("confirmPassword")!;
  expect(password).toHaveAttribute("autocomplete", "new-password");
  expect(confirm).toHaveAttribute("autocomplete", "new-password");
  expect(password).toHaveAttribute("placeholder", labels.passwordPlaceholder);
  expect(confirm).toHaveAttribute("placeholder", labels.confirmPlaceholder);
  expect(password).not.toHaveAttribute("name");
  expect(confirm).not.toHaveAttribute("name");
  expect(screen.queryByRole("link")).toBeNull();

  fill("password", "short");
  fill("confirmPassword", "different");
  fireEvent.click(button(labels.verify));
  expect(screen.getByText(labels.badPassword)).toBeVisible();
  expect(screen.getByText(labels.mismatch)).toBeVisible();
  expect(password).toHaveFocus();

  fill("password", newPassword);
  fireEvent.click(button(labels.verify));
  expect(screen.queryByText(labels.badPassword)).toBeNull();
  expect(screen.getByText(labels.mismatch)).toBeVisible();
  expect(confirm).toHaveFocus();

  const toggles = screen.getAllByRole("button", { name: labels.show });
  expect(toggles).toHaveLength(2);
  fireEvent.click(toggles[0]!);
  expect(password).toHaveAttribute("type", "text");
  expect(confirm).toHaveAttribute("type", "password");
  fireEvent.click(button(labels.hide));
  expect(password).toHaveAttribute("type", "password");

  fill("confirmPassword", newPassword);
  fireEvent.click(button(labels.verify));
  expect(button(labels.busy)).toBeDisabled();
  expect(password).toBeDisabled();
  expect(confirm).toBeDisabled();
  await advance();

  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.recovery.successTitle);
  expect(heading).toHaveFocus();
  expect(document.querySelector("[data-auth-logo]")).toBeNull();
  expect(document.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  expect(screen.queryByText(/Simulation only/i)).toBeNull();
  expect(document.querySelectorAll("p")).toHaveLength(0);

  const loginLink = screen.getByRole("link", {
    name: labels.recovery.backToLogin,
  });
  expect(loginLink).toHaveAttribute("href", "/login");
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
});
