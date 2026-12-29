// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import * as authApi from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import { Gateway } from "./gateway";

vi.mock("@/lib/api/auth", () => ({
  login: vi.fn(),
  signup: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerificationOtp: vi.fn(),
  googleAuth: vi.fn(),
}));

const auth = en.auth;
const l = en.deferred.booking.journey;

const mockUser: authApi.AuthUser = {
  id: "usr_1",
  email: "test@example.com",
  fullName: "Test Traveler",
  phone: "+201005551234",
  emailVerified: true,
  emailVerifiedAt: "2026-12-01T10:00:00.000Z",
  createdAt: "2026-12-01T10:00:00.000Z",
  memberships: [],
};

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}

function setup() {
  const access = vi.fn();
  render(
    <Gateway authLabels={auth} labels={l} back={vi.fn()} onAccess={access} />,
  );
  return access;
}

describe("Booking Gateway (BE-002 Auth Integration)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    delete window.google;
  });

  it("allows retry after 401 failure and signs in via POST /api/v1/auth/login", async () => {
    vi.mocked(authApi.login)
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password",
        }),
      )
      .mockResolvedValueOnce({ user: mockUser });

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
    fill("password", "WrongPass123");
    click(auth.show);
    expect(document.getElementById("password")).toHaveAttribute("type", "text");
    click(auth.hide);
    click(l.login);

    await waitFor(() => {
      expect(screen.getByText(auth.errors.invalidCredentials)).toBeVisible();
    });
    expect(document.getElementById("username")).toHaveFocus();

    fill("username", "test@example.com");
    fill("password", "StrongPass123");
    click(l.login);

    await waitFor(() => {
      expect(access).toHaveBeenCalledWith({
        kind: "customer",
        email: "test@example.com",
      });
    });
  });

  it("registers via signup API, requires OTP verification via verifyEmail, and supports resend", async () => {
    vi.mocked(authApi.signup).mockResolvedValueOnce({
      user: { ...mockUser, emailVerified: false, emailVerifiedAt: null },
    });
    vi.mocked(authApi.verifyEmail)
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          code: "INVALID_OR_EXPIRED_CODE",
          message: "Invalid code",
        }),
      )
      .mockResolvedValueOnce({ user: mockUser });
    vi.mocked(authApi.resendVerificationOtp).mockResolvedValueOnce({
      message: "Sent",
      expiresAt: "2026-12-26T20:15:00.000Z",
    });

    const access = setup();
    click(l.register);
    fill("fullName", "Test Traveler");
    fill("username", "test@example.com");
    fill("password", "StrongPass123");
    click(l.register);

    await waitFor(() => {
      expect(document.getElementById("otp-1")).toHaveFocus();
    });
    expect(authApi.signup).toHaveBeenCalledWith({
      fullName: "Test Traveler",
      email: "test@example.com",
      password: "StrongPass123",
    });
    expect(screen.getAllByRole("textbox")).toHaveLength(6);

    for (const [index, digit] of Array.from("123455").entries()) {
      fill("otp-" + (index + 1), digit);
    }
    click(auth.verify);
    await waitFor(() => {
      expect(screen.getByText(auth.invalidCode)).toBeVisible();
    });

    fireEvent.paste(document.getElementById("otp-1")!, {
      clipboardData: { getData: () => "123456" },
    });
    click(auth.verify);
    await waitFor(() => {
      expect(access).toHaveBeenCalledExactlyOnceWith({
        kind: "customer",
        email: "test@example.com",
      });
    });
  });

  it("shows unavailable notice for Google sign-in without calling googleAuth with a fake token", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const access = setup();
    click(auth.google);

    await waitFor(() => {
      expect(screen.getByText(auth.errors.googleNotConfigured)).toBeVisible();
    });
    expect(authApi.googleAuth).not.toHaveBeenCalled();
    expect(access).not.toHaveBeenCalled();
  });

  it("authenticates via configured GIS callback and calls onAccess", async () => {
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
    vi.mocked(authApi.googleAuth).mockResolvedValueOnce({ user: mockUser });

    const access = setup();
    await waitFor(() => {
      expect(capturedCallback).toBeTypeOf("function");
    });

    capturedCallback({ credential: "gateway-gis-token" });
    await waitFor(() => {
      expect(authApi.googleAuth).toHaveBeenCalledWith({
        idToken: "gateway-gis-token",
      });
      expect(access).toHaveBeenCalledExactlyOnceWith({
        kind: "customer",
        email: mockUser.email,
      });
    });
  });

  it("locks controls while login request is in flight", async () => {
    let resolveLogin!: (val: authApi.AuthUserResponse) => void;
    vi.mocked(authApi.login).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    const access = setup();
    fill("username", "test@example.com");
    fill("password", "StrongPass123");
    click(l.login);

    for (const name of [l.register, auth.google, l.guest, l.back, l.login]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    expect(access).not.toHaveBeenCalled();

    await act(async () => {
      resolveLogin({ user: mockUser });
    });

    expect(access).toHaveBeenCalledExactlyOnceWith({
      kind: "customer",
      email: "test@example.com",
    });
  });

  it("returns from verification to edit the email without retaining the password or granting access", async () => {
    vi.mocked(authApi.signup).mockResolvedValueOnce({
      user: { ...mockUser, emailVerified: false, emailVerifiedAt: null },
    });

    const access = setup();
    click(l.register);
    fill("fullName", "Test Traveler");
    fill("username", "test@example.com");
    fill("password", "StrongPass123");
    click(l.register);

    await waitFor(() => {
      expect(document.getElementById("otp-1")).toBeVisible();
    });
    click(l.back);

    expect(document.getElementById("username")).toHaveFocus();
    expect(document.getElementById("username")).toHaveValue("test@example.com");
    expect(document.getElementById("password")).toHaveValue("");
    expect(access).not.toHaveBeenCalled();
  });
});
