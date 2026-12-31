import type { Page, Route } from "@playwright/test";
import type { AuthUser } from "../../src/lib/api/auth";
import { AUTH_HINT_COOKIE_NAME } from "../../src/lib/auth/auth-hint";

const E2E_APP_ORIGIN = `http://127.0.0.1:${Number(process.env.PORT ?? 3100)}`;

export const MOCK_PERSONAL_USER: AuthUser = {
  id: "usr_e2e_personal",
  email: "private-login@example.com",
  fullName: "Tarek El-Masry",
  phone: "+201005551234",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [],
};

export const MOCK_CORPORATE_USER: AuthUser = {
  id: "usr_e2e_corporate",
  email: "layla.mansour@nukhba.example",
  fullName: "Layla Mansour",
  phone: "+201001112201",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [
    {
      memberId: "mem_e2e_1",
      organizationId: "org_e2e_1",
      organizationName: "Nukhba Executive Group",
      role: "admin",
      status: "active",
      joinedAt: "2026-11-01T09:00:00.000Z",
    },
  ],
};

export interface AuthMockGoogleError {
  status: number;
  code: string;
  message: string;
}

export interface AuthMockOptions {
  initialUser?: AuthUser | null;
  otpCode?: string;
  resendEmailUnavailable?: boolean;
  googleUser?: AuthUser | null;
  googleError?: AuthMockGoogleError | null;
  /** Artificial latency applied to GET /api/v1/auth/me to exercise session loading states. */
  meDelayMs?: number;
  /** Number of initial transient failures returned by GET /api/v1/auth/me before succeeding. */
  meFailureCount?: number;
  /** HTTP status used for simulated GET /api/v1/auth/me failures (defaults to 503). */
  meFailureStatus?: number;
  /** Emails accepted by the mocked password-recovery flow. Defaults to the main E2E fixture account. */
  recoveryEmails?: string[];
  /** Protected demo emails that must return the same recovery responses as unknown/protected accounts. */
  protectedDemoEmails?: string[];
}

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"] ?? "http://127.0.0.1:3100";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  };
}

function fulfillJson(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders(route),
    body: JSON.stringify(body),
  });
}

function parseJsonBody(route: Route): Record<string, unknown> {
  const raw = route.request().postData();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function installAuthApiMock(
  page: Page,
  options: AuthMockOptions = {},
): Promise<{
  getCurrentUser: () => AuthUser | null;
  setCurrentUser: (user: AuthUser | null) => void;
  setResendEmailUnavailable: (value: boolean) => void;
  setGoogleUser: (user: AuthUser | null) => void;
  setGoogleError: (error: AuthMockGoogleError | null) => void;
  getGoogleRequests: () => Array<Record<string, unknown>>;
}> {
  let currentUser: AuthUser | null = options.initialUser ?? null;
  const expectedOtp = options.otpCode ?? "123456";
  let resendEmailUnavailable = options.resendEmailUnavailable ?? false;
  let googleUser: AuthUser | null = options.googleUser ?? null;
  let googleError: AuthMockGoogleError | null = options.googleError ?? null;
  const meDelayMs = options.meDelayMs ?? 0;
  let meFailuresRemaining = options.meFailureCount ?? 0;
  const meFailureStatus = options.meFailureStatus ?? 503;
  const recoveryEmails = new Set(
    (options.recoveryEmails ?? ["private-recovery@example.com"]).map((email) =>
      email.trim().toLowerCase(),
    ),
  );
  const protectedDemoEmails = new Set(
    (options.protectedDemoEmails ?? []).map((email) =>
      email.trim().toLowerCase(),
    ),
  );
  const googleRequests: Array<Record<string, unknown>> = [];

  if (currentUser) {
    await page.context().addCookies([
      {
        name: AUTH_HINT_COOKIE_NAME,
        value: currentUser.memberships.length > 0 ? "corporate" : "personal",
        url: E2E_APP_ORIGIN,
        sameSite: "Lax",
      },
    ]);
  }

  await page.route("**/api/v1/auth/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: corsHeaders(route),
      });
      return;
    }

    const url = new URL(request.url());
    const path = url.pathname;
    const body = parseJsonBody(route);

    if (path.endsWith("/api/v1/auth/me") && request.method() === "GET") {
      if (meDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, meDelayMs));
      }
      if (meFailuresRemaining > 0) {
        meFailuresRemaining -= 1;
        await fulfillJson(route, meFailureStatus, {
          status: "error",
          message: "Temporary session service failure",
        });
        return;
      }
      if (!currentUser) {
        await fulfillJson(route, 401, {
          status: "fail",
          data: { code: "UNAUTHORIZED", message: "Authentication required" },
        });
        return;
      }
      await fulfillJson(route, 200, {
        status: "success",
        data: { user: currentUser },
      });
      return;
    }

    if (path.endsWith("/api/v1/auth/login") && request.method() === "POST") {
      const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (email === "error@example.com") {
        await fulfillJson(route, 401, {
          status: "fail",
          data: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password",
          },
        });
        return;
      }
      currentUser =
        email === MOCK_CORPORATE_USER.email
          ? MOCK_CORPORATE_USER
          : { ...MOCK_PERSONAL_USER, email };
      await fulfillJson(route, 200, {
        status: "success",
        data: { user: currentUser },
      });
      return;
    }

    if (path.endsWith("/api/v1/auth/signup") && request.method() === "POST") {
      const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (email === "error@example.com") {
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "EMAIL_ALREADY_EXISTS",
            message: "An account with this email already exists",
          },
        });
        return;
      }
      currentUser = {
        id: "usr_e2e_signup",
        email,
        fullName:
          typeof body.fullName === "string" ? body.fullName : "MASAR User",
        phone: typeof body.phone === "string" ? body.phone : null,
        emailVerified: false,
        emailVerifiedAt: null,
        createdAt: "2026-12-26T20:00:00.000Z",
        memberships: [],
      };
      await fulfillJson(route, 201, {
        status: "success",
        data: { user: currentUser },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/auth/verify-email") &&
      request.method() === "POST"
    ) {
      const code = typeof body.code === "string" ? body.code : "";
      if (code === "999999") {
        await fulfillJson(route, 429, {
          status: "fail",
          data: {
            code: "OTP_MAX_ATTEMPTS_EXCEEDED",
            message: "Maximum verification attempts exceeded",
          },
        });
        return;
      }
      if (!currentUser || code !== expectedOtp) {
        await fulfillJson(route, 400, {
          status: "fail",
          data: {
            code: "INVALID_OR_EXPIRED_CODE",
            message: "Verification code is invalid or has expired",
          },
        });
        return;
      }
      currentUser = {
        ...currentUser,
        emailVerified: true,
        emailVerifiedAt: "2026-12-26T20:01:00.000Z",
      };
      await fulfillJson(route, 200, {
        status: "success",
        data: { user: currentUser },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/auth/verify-email/resend") &&
      request.method() === "POST"
    ) {
      if (resendEmailUnavailable) {
        await fulfillJson(route, 503, {
          status: "error",
          code: "EMAIL_DELIVERY_UNAVAILABLE",
          message: "Unable to send email right now. Please try again shortly.",
        });
        return;
      }
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          message: "Verification code sent",
          expiresAt: "2026-12-26T20:15:00.000Z",
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/auth/forgot-password") &&
      request.method() === "POST"
    ) {
      const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (email === "error@example.com") {
        await fulfillJson(route, 429, {
          status: "fail",
          data: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many verification requests. Please try again later.",
          },
        });
        return;
      }
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          message:
            "If an account with that email exists, a password reset code has been sent.",
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/auth/reset-password") &&
      request.method() === "POST"
    ) {
      const code = typeof body.code === "string" ? body.code : "";
      const recoveryEmail =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const isRecoverable =
        recoveryEmails.has(recoveryEmail) &&
        !protectedDemoEmails.has(recoveryEmail);
      if (code !== expectedOtp || !isRecoverable) {
        await fulfillJson(route, 400, {
          status: "fail",
          data: {
            code: "INVALID_OR_EXPIRED_CODE",
            message: "Reset code is invalid or has expired",
          },
        });
        return;
      }
      currentUser = null;
      await fulfillJson(route, 200, {
        status: "success",
        data: { message: "Password has been reset successfully." },
      });
      return;
    }

    if (path.endsWith("/api/v1/auth/logout") && request.method() === "POST") {
      currentUser = null;
      await fulfillJson(route, 200, {
        status: "success",
        data: { message: "Signed out successfully" },
      });
      return;
    }

    if (path.endsWith("/api/v1/auth/google") && request.method() === "POST") {
      googleRequests.push(body);
      if (googleError) {
        await fulfillJson(route, googleError.status, {
          status: "fail",
          data: {
            code: googleError.code,
            message: googleError.message,
          },
        });
        return;
      }
      if (googleUser) {
        currentUser = googleUser;
        await fulfillJson(route, 200, {
          status: "success",
          data: { user: currentUser },
        });
        return;
      }
      await fulfillJson(route, 501, {
        status: "fail",
        data: {
          code: "GOOGLE_AUTH_NOT_CONFIGURED",
          message: "Google authentication is not configured on this server",
        },
      });
      return;
    }

    await fulfillJson(route, 404, {
      status: "fail",
      data: { code: "ROUTE_NOT_FOUND", message: `Route ${path} not found` },
    });
  });

  return {
    getCurrentUser: () => currentUser,
    setCurrentUser: (user: AuthUser | null) => {
      currentUser = user;
    },
    setResendEmailUnavailable: (value: boolean) => {
      resendEmailUnavailable = value;
    },
    setGoogleUser: (user: AuthUser | null) => {
      googleUser = user;
    },
    setGoogleError: (error: AuthMockGoogleError | null) => {
      googleError = error;
    },
    getGoogleRequests: () => [...googleRequests],
  };
}
