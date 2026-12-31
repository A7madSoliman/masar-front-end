import { ApiClientError } from "@/lib/api/client";
import { classifyServerValidationMessage } from "@/lib/validation/fields";

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export function isUnauthorizedApiError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.statusCode === 401 || error.code === "UNAUTHORIZED")
  );
}

export function isCorporateMembershipRequiredError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    error.code === "CORPORATE_MEMBERSHIP_REQUIRED"
  );
}

export function isCorporateAdminRequiredError(error: unknown): boolean {
  return (
    error instanceof ApiClientError && error.code === "CORPORATE_ADMIN_REQUIRED"
  );
}

export function isOrganizationContextRequiredError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    error.code === "ORGANIZATION_CONTEXT_REQUIRED"
  );
}

export function isTripNotFoundError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.code === "TRIP_NOT_FOUND" || error.statusCode === 404)
  );
}

export function isStatementNotFoundError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.code === "STATEMENT_NOT_FOUND" ||
      error.code === "ORGANIZATION_NOT_FOUND" ||
      error.statusCode === 404)
  );
}

export interface InviteMemberErrorLabels {
  fullNameTooShort: string;
  fullNameTooLong: string;
  fullNameInvalidChars: string;
  invalidEmail: string;
  duplicateActive: string;
  duplicatePending: string;
  duplicateDisabled: string;
  invalidRole: string;
  demoAccountRestricted: string;
  rateLimited: string;
  networkError: string;
  generic: string;
}

export interface MappedInviteApiError {
  fieldErrors: Partial<Record<"fullName" | "email" | "role", string>>;
  formError: string | null;
}

export function mapInviteMemberApiError(
  error: unknown,
  labels: InviteMemberErrorLabels,
): MappedInviteApiError {
  if (!(error instanceof ApiClientError)) {
    return { fieldErrors: {}, formError: labels.generic };
  }

  if (error.code === "NETWORK_ERROR") {
    return { fieldErrors: {}, formError: labels.networkError };
  }

  if (error.code === "RATE_LIMIT_EXCEEDED" || error.statusCode === 429) {
    return { fieldErrors: {}, formError: labels.rateLimited };
  }

  if (error.code === "DEMO_ACCOUNT_RESTRICTED") {
    return { fieldErrors: {}, formError: labels.demoAccountRestricted };
  }

  if (error.code === "MEMBER_ALREADY_ACTIVE") {
    return {
      fieldErrors: { email: labels.duplicateActive },
      formError: null,
    };
  }

  if (error.code === "MEMBER_ALREADY_PENDING") {
    return {
      fieldErrors: { email: labels.duplicatePending },
      formError: null,
    };
  }

  if (error.code === "MEMBER_ALREADY_DISABLED") {
    return {
      fieldErrors: { email: labels.duplicateDisabled },
      formError: null,
    };
  }

  if (error.code === "VALIDATION_ERROR") {
    const fieldErrors: Partial<Record<"fullName" | "email" | "role", string>> =
      {};

    if (error.fieldErrors?.fullName?.length) {
      const kind = classifyServerValidationMessage(error.fieldErrors.fullName);
      fieldErrors.fullName =
        kind === "invalidChars"
          ? labels.fullNameInvalidChars
          : kind === "tooLong"
            ? labels.fullNameTooLong
            : labels.fullNameTooShort;
    }

    if (error.fieldErrors?.email?.length) {
      fieldErrors.email = labels.invalidEmail;
    }

    if (error.fieldErrors?.role?.length) {
      fieldErrors.role = labels.invalidRole;
    }

    if (Object.keys(fieldErrors).length > 0) {
      return { fieldErrors, formError: null };
    }
  }

  return { fieldErrors: {}, formError: labels.generic };
}

export interface MemberActionErrorLabels {
  lastActiveAdmin: string;
  resendCooldown: string;
  emailDeliveryUnavailable: string;
  invalidTransition: string;
  memberNotFound: string;
  demoAccountRestricted: string;
  rateLimited: string;
  networkError: string;
  generic: string;
}

export interface MappedMemberActionError {
  message: string;
  shouldRefetch: boolean;
}

export function mapMemberActionApiError(
  error: unknown,
  labels: MemberActionErrorLabels,
): MappedMemberActionError {
  if (!(error instanceof ApiClientError)) {
    return { message: labels.generic, shouldRefetch: false };
  }

  switch (error.code) {
    case "NETWORK_ERROR":
      return { message: labels.networkError, shouldRefetch: false };
    case "LAST_ACTIVE_ADMIN":
      return { message: labels.lastActiveAdmin, shouldRefetch: true };
    case "INVITE_RESEND_COOLDOWN":
      return { message: labels.resendCooldown, shouldRefetch: false };
    case "EMAIL_DELIVERY_UNAVAILABLE":
      return {
        message: labels.emailDeliveryUnavailable,
        shouldRefetch: false,
      };
    case "INVALID_MEMBER_TRANSITION":
      return { message: labels.invalidTransition, shouldRefetch: true };
    case "MEMBER_NOT_FOUND":
      return { message: labels.memberNotFound, shouldRefetch: true };
    case "DEMO_ACCOUNT_RESTRICTED":
      return { message: labels.demoAccountRestricted, shouldRefetch: false };
    case "RATE_LIMIT_EXCEEDED":
      return { message: labels.rateLimited, shouldRefetch: false };
    default:
      return {
        message: error.statusCode === 429 ? labels.rateLimited : labels.generic,
        shouldRefetch: false,
      };
  }
}

export interface AcceptInviteErrorLabels {
  tokenRequired: string;
  invalidOrExpired: string;
  emailVerificationRequired: string;
  alreadyActive: string;
  rateLimited: string;
  networkError: string;
  generic: string;
}

export interface MappedAcceptInviteError {
  fieldError: string | null;
  formError: string | null;
  isAlreadyActive: boolean;
}

export function mapAcceptInviteApiError(
  error: unknown,
  labels: AcceptInviteErrorLabels,
): MappedAcceptInviteError {
  if (!(error instanceof ApiClientError)) {
    return {
      fieldError: null,
      formError: labels.generic,
      isAlreadyActive: false,
    };
  }

  switch (error.code) {
    case "NETWORK_ERROR":
      return {
        fieldError: null,
        formError: labels.networkError,
        isAlreadyActive: false,
      };
    case "INVALID_OR_EXPIRED_INVITE":
      return {
        fieldError: labels.invalidOrExpired,
        formError: null,
        isAlreadyActive: false,
      };
    case "EMAIL_VERIFICATION_REQUIRED":
      return {
        fieldError: null,
        formError: labels.emailVerificationRequired,
        isAlreadyActive: false,
      };
    case "MEMBER_ALREADY_ACTIVE":
      return {
        fieldError: null,
        formError: labels.alreadyActive,
        isAlreadyActive: true,
      };
    case "RATE_LIMIT_EXCEEDED":
      return {
        fieldError: null,
        formError: labels.rateLimited,
        isAlreadyActive: false,
      };
    case "VALIDATION_ERROR": {
      if (error.fieldErrors?.token?.length) {
        const kind = classifyServerValidationMessage(error.fieldErrors.token);
        return {
          fieldError:
            kind === "required"
              ? labels.tokenRequired
              : labels.invalidOrExpired,
          formError: null,
          isAlreadyActive: false,
        };
      }
      return {
        fieldError: labels.invalidOrExpired,
        formError: null,
        isAlreadyActive: false,
      };
    }
    default:
      return {
        fieldError: null,
        formError:
          error.statusCode === 429 ? labels.rateLimited : labels.generic,
        isAlreadyActive: false,
      };
  }
}
