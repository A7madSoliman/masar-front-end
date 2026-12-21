// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { Login } from "./login";

vi.mock("@/lib/i18n/navigation", () => ({ Link: "a" }));

const labels = en.auth;
const password = "login-demo-only";
const button = (name: string) => screen.getByRole("button", { name });
const advance = (ms = 310) => act(() => vi.advanceTimersByTimeAsync(ms));
function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}
function signIn(address = "user@example.com", secret = password) {
  fill("email", address);
  fill("password", secret);
  fireEvent.click(button(labels.login.submit));
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it("renders the Figma-aligned header, fields, options row and signup link without a caption", () => {
  render(<Login labels={labels} />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.login.title);
  expect(screen.getByText(labels.login.subtitle)).toBeVisible();
  expect(screen.queryByText(/Simulation only/i)).toBeNull();

  const email = document.getElementById("email")!;
  expect(email).toHaveAttribute("type", "email");
  expect(email).toHaveAttribute("autocomplete", "email");
  expect(email).toHaveAttribute("aria-required", "true");
  expect(email).toHaveAttribute("placeholder", labels.emailPlaceholder);
  expect(document.querySelector('label[for="email"]')).toHaveTextContent(
    labels.email,
  );
  expect(document.querySelector('label[for="email"]')).not.toHaveTextContent(
    "*",
  );

  const secret = document.getElementById("password")!;
  expect(secret).toHaveAttribute("type", "password");
  expect(secret).toHaveAttribute("autocomplete", "current-password");
  expect(secret).toHaveAttribute("aria-required", "true");
  expect(secret).toHaveAttribute("placeholder", labels.passwordPlaceholder);

  expect(
    screen.getByRole("checkbox", { name: labels.login.remember }),
  ).toBeChecked();
  expect(
    screen.getByRole("button", { name: labels.login.forgot }),
  ).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.getByRole("link", { name: labels.login.createAccount }),
  ).toHaveAttribute("href", "/signup");
});

it("validates email and password inline, focuses the first invalid field and lets the user inspect the password", () => {
  render(<Login labels={labels} />);
  fireEvent.click(button(labels.login.submit));
  expect(screen.getByText(labels.badEmail)).toBeVisible();
  expect(screen.getByText(labels.badPassword)).toBeVisible();
  expect(document.getElementById("email")).toHaveFocus();
  expect(screen.queryByRole("dialog")).toBeNull();

  fill("email", "not-an-email");
  fill("password", "short");
  fireEvent.click(button(labels.login.submit));
  expect(screen.getByText(labels.badEmail)).toBeVisible();
  expect(screen.getByText(labels.badPassword)).toBeVisible();

  fill("email", "user@example.com");
  fireEvent.click(button(labels.login.submit));
  expect(screen.queryByText(labels.badEmail)).toBeNull();
  expect(screen.getByText(labels.badPassword)).toBeVisible();
  expect(document.getElementById("password")).toHaveFocus();

  fireEvent.click(button(labels.show));
  expect(document.getElementById("password")).toHaveAttribute("type", "text");
  fireEvent.click(button(labels.hide));
  expect(document.getElementById("password")).toHaveAttribute(
    "type",
    "password",
  );
});

it("shows accessible inline failure feedback for error@example.com and retries cleanly", async () => {
  render(<Login labels={labels} />);
  signIn("error@example.com");
  await advance();
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent(labels.failed);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.login.title,
  );
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.change(document.getElementById("email")!, {
    target: { value: "user@example.com" },
  });
  fireEvent.click(button(labels.login.submit));
  await advance();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.login.success,
  );
});

it("signs in by email without OTP, locks both actions while busy and shows success actions", async () => {
  render(<Login labels={labels} />);
  const submit = button(labels.login.submit);
  const google = button(labels.google);
  signIn();
  expect(submit).toBeDisabled();
  expect(google).toBeDisabled();
  expect(screen.getByRole("button", { name: labels.busy })).toBeDisabled();
  expect(document.getElementById("email")).toBeDisabled();
  await advance();
  expect(screen.queryByRole("dialog")).toBeNull();
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.login.success);
  expect(screen.getByText(labels.login.successBody)).toBeVisible();
  expect(heading).toHaveFocus();
  expect(screen.getByRole("link", { name: labels.booking })).toHaveAttribute(
    "href",
    "/booking",
  );
  expect(screen.getByRole("link", { name: labels.home })).toHaveAttribute(
    "href",
    "/",
  );
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
});

it("signs in with the simulated Google shortcut without OTP and locks both actions", async () => {
  render(<Login labels={labels} />);
  const submit = button(labels.login.submit);
  const google = button(labels.google);
  fireEvent.click(google);
  expect(submit).toBeDisabled();
  expect(google).toBeDisabled();
  await advance();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.login.success,
  );
});

it("keeps the remember-me preference in React state only", () => {
  render(<Login labels={labels} />);
  const remember = screen.getByRole("checkbox", {
    name: labels.login.remember,
  });
  expect(remember).toBeChecked();
  fireEvent.click(remember);
  expect(remember).not.toBeChecked();
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
  fireEvent.click(remember);
  expect(remember).toBeChecked();
});

it("shows a calm inline recovery note instead of navigating to a missing route", () => {
  render(<Login labels={labels} />);
  const forgot = screen.getByRole("button", { name: labels.login.forgot });
  expect(screen.queryByRole("link", { name: labels.login.forgot })).toBeNull();
  fireEvent.click(forgot);
  const note = screen.getByRole("status");
  expect(note).toHaveTextContent(labels.login.forgotNote);
  expect(forgot).toHaveAttribute("aria-expanded", "true");
  expect(forgot).toHaveAttribute("aria-controls", note.id);
  fireEvent.click(forgot);
  expect(screen.queryByRole("status")).toBeNull();
  expect(forgot).toHaveAttribute("aria-expanded", "false");
});
