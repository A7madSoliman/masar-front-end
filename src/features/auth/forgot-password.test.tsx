// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/api/auth";
import en from "../../../messages/en.json";
import { ForgotPassword } from "./forgot-password";
import { AuthSessionProvider } from "./session-context";

const { mockReplace } = vi.hoisted(() => ({ mockReplace: vi.fn() }));

vi.mock("@/lib/i18n/navigation", () => ({
  Link: "a",
  useRouter: () => ({ replace: mockReplace }),
}));

const labels = en.auth;
const personalUser: AuthUser = {
  id: "usr_reset_1",
  email: "user@example.com",
  fullName: "Tarek El-Masry",
  phone: "+201005551234",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [],
};
const newPassword = "ResetDemo123";
const button = (name: string) => screen.getByRole("button", { name });
const digit = (index: number) => document.getElementById("otp-" + index)!;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}

afterEach(() => {
  vi.restoreAllMocks();
  mockReplace.mockReset();
});

it("completes the 4-step password recovery flow against BE-002 APIs", async () => {
  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { message: "Sent" } }, 200),
    )
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { message: "Reset" } }, 200),
    );

  render(<ForgotPassword labels={labels} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.recovery.title,
  );

  fill("email", "User@Example.com");
  fireEvent.click(button(labels.recovery.sendCode));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.verificationTitle,
    );
  });
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/forgot-password$/),
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ email: "user@example.com" }),
    }),
  );

  fireEvent.paste(digit(1), { clipboardData: { getData: () => "482910" } });
  fireEvent.click(button(labels.verify));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.recovery.resetTitle,
    );
  });

  fill("password", "weak");
  fill("confirmPassword", "mismatch");
  fireEvent.click(button(labels.verify));
  expect(screen.getByText(labels.weakPassword)).toBeVisible();
  expect(screen.getByText(labels.mismatch)).toBeVisible();

  fill("password", newPassword);
  fill("confirmPassword", newPassword);
  fireEvent.click(button(labels.verify));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.recovery.successTitle,
    );
  });
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/reset-password$/),
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({
        email: "user@example.com",
        code: "482910",
        newPassword,
      }),
    }),
  );
  expect(
    screen.getByRole("link", { name: labels.recovery.backToLogin }),
  ).toHaveAttribute("href", "/login");
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
});

it("offers returning to OTP step when backend rejects reset code", async () => {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { message: "Sent" } }, 200),
    )
    .mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "INVALID_OR_EXPIRED_CODE",
            message: "Reset code is invalid or has expired",
          },
        },
        400,
      ),
    );

  render(<ForgotPassword labels={labels} />);
  fill("email", "user@example.com");
  fireEvent.click(button(labels.recovery.sendCode));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.verificationTitle,
    );
  });

  fireEvent.paste(digit(1), { clipboardData: { getData: () => "000000" } });
  fireEvent.click(button(labels.verify));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.recovery.resetTitle,
    );
  });

  fill("password", newPassword);
  fill("confirmPassword", newPassword);
  fireEvent.click(button(labels.verify));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.invalidCode);
  fireEvent.click(button(labels.recovery.backToCode));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.verificationTitle,
    );
  });
});

it("treats a legacy DEMO_ACCOUNT_RESTRICTED forgot-password response as generic success and advances to OTP", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    jsonResponse(
      {
        status: "fail",
        data: {
          code: "DEMO_ACCOUNT_RESTRICTED",
          message:
            "Password reset is disabled for the shared portfolio demo account",
        },
      },
      403,
    ),
  );

  render(<ForgotPassword labels={labels} />);
  fill("email", "demo@masar.test");
  fireEvent.click(button(labels.recovery.sendCode));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.verificationTitle,
    );
  });
  expect(
    screen.queryByText(labels.errors.demoAccountRestricted),
  ).not.toBeInTheDocument();
});

it("hides DEMO_ACCOUNT_RESTRICTED during reset and shows the same invalid-code recovery UI as unknown emails", async () => {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { message: "Sent" } }, 200),
    )
    .mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "DEMO_ACCOUNT_RESTRICTED",
            message:
              "Password reset is disabled for the shared portfolio demo account",
          },
        },
        403,
      ),
    );

  render(<ForgotPassword labels={labels} />);
  fill("email", "demo@masar.test");
  fireEvent.click(button(labels.recovery.sendCode));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.verificationTitle,
    );
  });
  fireEvent.paste(digit(1), { clipboardData: { getData: () => "123456" } });
  fireEvent.click(button(labels.verify));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.recovery.resetTitle,
    );
  });
  fill("password", newPassword);
  fill("confirmPassword", newPassword);
  fireEvent.click(button(labels.verify));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.invalidCode);
  expect(
    screen.queryByText(labels.errors.demoAccountRestricted),
  ).not.toBeInTheDocument();
  const back = button(labels.recovery.backToCode);
  expect(back).toBeVisible();
  fireEvent.click(back);
  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.verificationTitle,
    );
  });
});

it("shows localized alert when forgot-password is rate limited", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    jsonResponse(
      {
        status: "fail",
        data: { code: "RATE_LIMIT_EXCEEDED", message: "Too many requests" },
      },
      429,
    ),
  );

  render(<ForgotPassword labels={labels} />);
  fill("email", "user@example.com");
  fireEvent.click(button(labels.recovery.sendCode));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.rateLimited);
});

describe("forgot-password session guard", () => {
  function renderWithSession() {
    return render(
      <AuthSessionProvider>
        <ForgotPassword labels={labels} />
      </AuthSessionProvider>,
    );
  }

  it("renders a neutral checking-session state while /auth/me is pending", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () => new Promise<Response>(() => {}),
    );
    const { container } = renderWithSession();

    const loading = container.querySelector("[data-auth-session-loading]");
    expect(loading).not.toBeNull();
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(labels.checkingSession)).toBeVisible();
    expect(document.getElementById("email")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.recovery.sendCode }),
    ).not.toBeInTheDocument();
  });

  it("renders a retryable session error and never shows the recovery form when /auth/me fails persistently", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Failed to fetch"));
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
    expect(document.getElementById("email")).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    fireEvent.click(screen.getByRole("button", { name: labels.sessionRetry }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(4);
      expect(
        container.querySelector("[data-auth-session-loading]"),
      ).not.toBeNull();
    });
  });

  it("redirects an authenticated personal visitor to /account with a neutral loading state", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: personalUser } }),
    );
    const { container } = renderWithSession();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/account");
    });
    expect(
      container.querySelector("[data-auth-session-loading]"),
    ).not.toBeNull();
    expect(document.getElementById("email")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.recovery.sendCode }),
    ).not.toBeInTheDocument();
  });

  it("redirects an authenticated corporate visitor to /dashboard", async () => {
    const corporateUser: AuthUser = {
      ...personalUser,
      memberships: [
        {
          memberId: "mem_1",
          organizationId: "org_1",
          organizationName: "Nukhba Executive Group",
          role: "admin",
          status: "active",
          joinedAt: "2026-11-01T09:00:00.000Z",
        },
      ],
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: corporateUser } }),
    );
    renderWithSession();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });
  });
});
