import { apiRequest } from "./client";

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

export function getMe(signal?: AbortSignal): Promise<AuthUserResponse> {
  return apiRequest<AuthUserResponse>("/api/v1/auth/me", {
    method: "GET",
    signal,
  });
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
