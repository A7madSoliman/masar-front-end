// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/api/auth";
import en from "../../../messages/en.json";
import { OtpVerificationPanel } from "./otp";
import { AuthSessionProvider } from "./session-context";
import { Signup } from "./signup";

const mockReplace = vi.fn();
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string | { pathname: string; query?: Record<string, string> };
    children: React.ReactNode;
  }) => {
    const resolved =
      typeof href === "string"
        ? href
        : `${href.pathname}${href.query ? `?${new URLSearchParams(href.query).toString()}` : ""}`;
    return (
      <a href={resolved} {...rest}>
        {children}
      </a>
    );
  },
}));

const labels = en.auth;
const password = "SignupDemo123";
const button = (name: string) => screen.getByRole("button", { name });
const digit = (index: number) => document.getElementById("otp-" + index)!;

const createdUser: AuthUser = {
  id: "usr_signup_1",
  email: "user@example.com",
  fullName: "Nadia Mansour",
  phone: "+201001234567",
  emailVerified: false,
  emailVerifiedAt: null,
  createdAt: "2026-12-26T20:00:00.000Z",
  memberships: [],
};

const verifiedUser: AuthUser = {
  ...createdUser,
  emailVerified: true,
  emailVerifiedAt: "2026-12-26T20:01:00.000Z",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}

function register(confirmation = password) {
  fill("fullName", "Nadia Mansour");
  fill("email", "user@example.com");
  fill("phone", "1001234567");
  fill("password", password);
  fill("confirmPassword", confirmation);
  fireEvent.click(button(labels.create));
}

function paste(code: string) {
  fireEvent.paste(digit(1), { clipboardData: { getData: () => code } });
}

beforeEach(() => {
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
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete window.google;
  mockReplace.mockReset();
  window.history.replaceState(null, "", "/");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

it("renders full name, email, phone, password and confirm fields cleanly", () => {
  render(<Signup labels={labels} />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.welcome);
  expect(heading).toHaveTextContent(labels.welcomeLead);
  expect(document.getElementById("fullName")).toHaveAttribute(
    "autocomplete",
    "name",
  );
  expect(document.getElementById("email")).toHaveAttribute(
    "aria-required",
    "true",
  );
  expect(document.getElementById("phone")).toHaveAttribute(
    "placeholder",
    labels.phonePlaceholder,
  );
  expect(document.getElementById("password")).toHaveAttribute(
    "placeholder",
    labels.passwordPlaceholder,
  );
});

it("validates full name (3-80), country-aware phone, strong password, and over-limit password client-side", () => {
  render(<Signup labels={labels} />);
  fill("fullName", "Ab");
  fill("email", "user@example.com");
  fill("phone", "123456");
  fill("password", "onlyletters");
  fill("confirmPassword", "different");
  fireEvent.click(button(labels.create));

  expect(screen.getByText(labels.fullNameTooShort)).toBeVisible();
  expect(
    screen.getByText(labels.phoneInvalidForCountry.replace("{digits}", "10")),
  ).toBeVisible();
  expect(screen.getByText(labels.weakPassword)).toBeVisible();
  expect(screen.getByText(labels.mismatch)).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();

  // Over 80 chars name + over 72 UTF-8 bytes password show plain contextual messages
  fill("fullName", "A".repeat(81));
  fill("phone", "01001234567");
  fill("password", `${"ب".repeat(36)}a1`);
  fill("confirmPassword", `${"ب".repeat(36)}a1`);
  fireEvent.click(button(labels.create));

  expect(screen.getByText(labels.fullNameTooLong)).toBeVisible();
  expect(screen.getByText(labels.passwordTooLong)).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("submits signup, verifies OTP against backend API, and surfaces 409 conflicts", async () => {
  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "EMAIL_ALREADY_EXISTS",
            message: "An account with this email already exists",
          },
        },
        409,
      ),
    )
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: createdUser } }, 201),
    )
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: verifiedUser } }, 200),
    );

  render(<Signup labels={labels} />);
  register();

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.emailExists);
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(button(labels.create));
  const dialog = await screen.findByRole("dialog", {
    name: labels.verificationTitle,
  });
  expect(within(dialog).getByText(labels.brand)).toBeVisible();
  await waitFor(() => {
    expect(digit(1)).toHaveFocus();
  });

  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/signup$/),
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({
        fullName: "Nadia Mansour",
        email: "user@example.com",
        phone: "+201001234567",
        password,
      }),
    }),
  );

  paste("654321");
  fireEvent.click(within(dialog).getByRole("button", { name: labels.verify }));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.success,
    );
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/verify-email$/),
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ code: "654321" }),
    }),
  );
});

it("shows unavailable notice on Google signup without sending a fake token", async () => {
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  render(<Signup labels={labels} />);
  fireEvent.click(button(labels.google));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.googleNotConfigured);
  expect(fetchSpy).not.toHaveBeenCalled();
});

it("completes configured GIS Google signup and skips OTP verification", async () => {
  vi.stubEnv(
    "NEXT_PUBLIC_GOOGLE_CLIENT_ID",
    "test-client.apps.googleusercontent.com",
  );
  let capturedCallback!: (response: { credential?: string }) => void;
  window.google = {
    accounts: {
      id: {
        initialize: (config) => {
          capturedCallback = config.callback;
        },
        renderButton: () => {},
      },
    },
  };

  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: verifiedUser } }, 200),
    );

  render(<Signup labels={labels} />);
  await waitFor(() => {
    expect(capturedCallback).toBeTypeOf("function");
  });

  capturedCallback({ credential: "gis-signup-token" });
  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.success,
    );
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/google$/),
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ idToken: "gis-signup-token" }),
    }),
  );
});

it("enables resend immediately after OTP lockout (429) and verifies with a fresh code", async () => {
  const onVerified = vi.fn();
  const onVerifyCode = vi
    .fn<(code: string) => Promise<void>>()
    .mockRejectedValueOnce(
      Object.assign(new Error("Locked"), {
        name: "ApiClientError",
      }),
    );

  // Use real fetch inside OtpVerificationPanel? Call ApiClientError via real error class:
  const { ApiClientError } = await import("@/lib/api/client");
  onVerifyCode.mockReset();
  onVerifyCode
    .mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 429,
        code: "OTP_MAX_ATTEMPTS_EXCEEDED",
        message: "Max attempts exceeded",
      }),
    )
    .mockResolvedValueOnce(undefined);
  const onResendCode = vi.fn<() => Promise<void>>().mockResolvedValueOnce();

  render(
    <OtpVerificationPanel
      labels={labels}
      surface="light"
      onVerifyCode={onVerifyCode}
      onResendCode={onResendCode}
      onVerified={onVerified}
    />,
  );

  expect(button(labels.resend)).toBeDisabled();
  paste("000000");
  fireEvent.click(button(labels.verify));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.otpLocked);
  expect(button(labels.resend)).toBeEnabled();

  fireEvent.click(button(labels.resend));
  await waitFor(() => {
    expect(onResendCode).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent(labels.resent);
  });

  paste("123456");
  fireEvent.click(button(labels.verify));
  await waitFor(() => {
    expect(onVerified).toHaveBeenCalledWith("123456");
  });
});

it("surfaces localized retry message when OTP resend fails with 503 EMAIL_DELIVERY_UNAVAILABLE", async () => {
  const { ApiClientError } = await import("@/lib/api/client");
  const onVerifyCode = vi
    .fn<(code: string) => Promise<void>>()
    .mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 429,
        code: "OTP_MAX_ATTEMPTS_EXCEEDED",
        message: "Max attempts exceeded",
      }),
    );
  const onResendCode = vi.fn<() => Promise<void>>().mockRejectedValueOnce(
    new ApiClientError({
      statusCode: 503,
      code: "EMAIL_DELIVERY_UNAVAILABLE",
      message: "Unable to send email right now. Please try again shortly.",
    }),
  );

  render(
    <OtpVerificationPanel
      labels={labels}
      surface="light"
      onVerifyCode={onVerifyCode}
      onResendCode={onResendCode}
      onVerified={vi.fn()}
    />,
  );

  paste("000000");
  fireEvent.click(button(labels.verify));
  await screen.findByRole("alert");

  fireEvent.click(button(labels.resend));
  await waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent(
      labels.errors.emailDeliveryUnavailable,
    );
  });
  expect(button(labels.resend)).toBeEnabled();
});

it("keeps legacy timer and checkCode fallback for unmigrated /booking gateway", async () => {
  vi.useFakeTimers();
  const verified = vi.fn();
  render(
    <OtpVerificationPanel
      labels={labels}
      surface="dark"
      onVerified={verified}
    />,
  );

  paste("123455");
  fireEvent.click(button(labels.verify));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(screen.getByRole("alert")).toHaveTextContent(labels.invalidCode);

  await act(() => vi.advanceTimersByTimeAsync(59000));
  expect(screen.getByRole("alert")).toHaveTextContent(labels.expired);
  expect(button(labels.resend)).toBeEnabled();

  fireEvent.click(button(labels.resend));
  paste("123456");
  fireEvent.click(button(labels.verify));
  expect(verified).toHaveBeenCalledTimes(1);
});

it("preserves safe ?next= invite return path across login link and redirects after OTP verification", async () => {
  window.history.replaceState(
    null,
    "",
    `/fr/signup?next=${encodeURIComponent("/fr/dashboard/accept-invite")}`,
  );
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: createdUser } }, 201),
    )
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: verifiedUser } }, 200),
    );

  render(<Signup labels={labels} locale="fr" />);
  expect(screen.getByRole("link", { name: labels.loginLink })).toHaveAttribute(
    "href",
    `/login?next=${encodeURIComponent("/fr/dashboard/accept-invite")}`,
  );

  register();
  const dialog = await screen.findByRole("dialog", {
    name: labels.verificationTitle,
  });
  paste("123456");
  fireEvent.click(within(dialog).getByRole("button", { name: labels.verify }));

  await waitFor(() => {
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/accept-invite");
  });
});

describe("authenticated session guard on signup", () => {
  function renderWithSession() {
    return render(
      <AuthSessionProvider>
        <Signup labels={labels} locale="en" />
      </AuthSessionProvider>,
    );
  }

  it("renders a neutral checking-session skeleton without any form while /auth/me is pending", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () => new Promise<Response>(() => {}),
    );
    const { container } = renderWithSession();

    const loading = container.querySelector("[data-auth-session-loading]");
    expect(loading).not.toBeNull();
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(labels.checkingSession)).toBeVisible();
    expect(document.getElementById("fullName")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.create }),
    ).not.toBeInTheDocument();
  });

  it("shows a neutral session error with retry and no signup form when /auth/me fails persistently", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    const { container } = renderWithSession();

    await waitFor(
      () => {
        expect(
          container.querySelector("[data-auth-session-error]"),
        ).not.toBeNull();
      },
      { timeout: 2500 },
    );
    expect(
      container.querySelector("[data-auth-session-error]"),
    ).toHaveTextContent(labels.sessionUnavailable);
    expect(document.getElementById("fullName")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.create }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: labels.sessionRetry }),
    ).toBeVisible();
  });

  it("redirects an already-authenticated visitor from /signup to /account", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: verifiedUser } }, 200),
    );
    renderWithSession();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/account");
    });
    expect(document.getElementById("fullName")).toBeNull();
  });

  it("keeps the in-page verification dialog and success card without triggering the redirect guard", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(
          {
            status: "fail",
            data: { code: "UNAUTHORIZED", message: "Authentication required" },
          },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { user: createdUser } }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { user: verifiedUser } }, 200),
      );

    renderWithSession();
    await waitFor(() => {
      expect(document.getElementById("fullName")).not.toBeNull();
    });

    register();
    const dialog = await screen.findByRole("dialog", {
      name: labels.verificationTitle,
    });
    expect(dialog).toBeVisible();
    expect(mockReplace).not.toHaveBeenCalled();

    paste("654321");
    fireEvent.click(
      within(dialog).getByRole("button", { name: labels.verify }),
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        labels.success,
      );
    });
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
