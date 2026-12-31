import { ApiClientError, apiRequest } from "./client";

export type CorporateRole = "admin" | "employee";

export interface ActiveOrganizationMembership {
  memberId: string;
  organizationId: string;
  organizationName: string;
  role: CorporateRole;
  status: "active";
  joinedAt: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  memberships: ActiveOrganizationMembership[];
}

export interface SignupPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface VerifyEmailPayload {
  code: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  code: string;
  newPassword: string;
}

export interface GoogleAuthPayload {
  idToken: string;
}

export interface AuthUserResponse {
  user: AuthUser;
}

export interface AuthMessageResponse {
  message: string;
}

export interface ResendOtpResponse {
  message: string;
  expiresAt: string;
}

export function signup(payload: SignupPayload): Promise<AuthUserResponse> {
  return apiRequest<AuthUserResponse>("/api/v1/auth/signup", {
    method: "POST",
    body: payload,
  });
}

export function login(payload: LoginPayload): Promise<AuthUserResponse> {
  return apiRequest<AuthUserResponse>("/api/v1/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function logout(options?: {
  keepalive?: boolean;
}): Promise<AuthMessageResponse> {
  return apiRequest<AuthMessageResponse>("/api/v1/auth/logout", {
    method: "POST",
    keepalive: options?.keepalive,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isActiveMembership(
  value: unknown,
): value is ActiveOrganizationMembership {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.memberId === "string" &&
    typeof value.organizationId === "string" &&
    typeof value.organizationName === "string" &&
    (value.role === "admin" || value.role === "employee") &&
    value.status === "active" &&
    (value.joinedAt === null || typeof value.joinedAt === "string")
  );
}

function isAuthUser(value: unknown): value is AuthUser {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    typeof value.fullName === "string" &&
    (value.phone === null || typeof value.phone === "string") &&
    typeof value.emailVerified === "boolean" &&
    (value.emailVerifiedAt === null ||
      typeof value.emailVerifiedAt === "string") &&
    typeof value.createdAt === "string" &&
    Array.isArray(value.memberships) &&
    value.memberships.every(isActiveMembership)
  );
}

export async function getMe(signal?: AbortSignal): Promise<AuthUserResponse> {
  const response = await apiRequest<unknown>("/api/v1/auth/me", {
    method: "GET",
    signal,
  });
  if (!isRecord(response) || !isAuthUser(response.user)) {
    throw new ApiClientError({
      statusCode: 200,
      code: "INVALID_RESPONSE",
      message: "Received an invalid session response from the server",
    });
  }
  return { user: response.user };
}

export function verifyEmail(
  payload: VerifyEmailPayload,
): Promise<AuthUserResponse> {
  return apiRequest<AuthUserResponse>("/api/v1/auth/verify-email", {
    method: "POST",
    body: payload,
  });
}

export function resendVerificationOtp(): Promise<ResendOtpResponse> {
  return apiRequest<ResendOtpResponse>("/api/v1/auth/verify-email/resend", {
    method: "POST",
  });
}

export function forgotPassword(
  payload: ForgotPasswordPayload,
): Promise<AuthMessageResponse> {
  return apiRequest<AuthMessageResponse>("/api/v1/auth/forgot-password", {
    method: "POST",
    body: payload,
  });
}

export function resetPassword(
  payload: ResetPasswordPayload,
): Promise<AuthMessageResponse> {
  return apiRequest<AuthMessageResponse>("/api/v1/auth/reset-password", {
    method: "POST",
    body: payload,
  });
}

export function googleAuth(
  payload: GoogleAuthPayload,
): Promise<AuthUserResponse> {
  return apiRequest<AuthUserResponse>("/api/v1/auth/google", {
    method: "POST",
    body: payload,
  });
}
