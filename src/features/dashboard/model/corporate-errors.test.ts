import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import {
  isAbortError,
  isCorporateAdminRequiredError,
  isCorporateMembershipRequiredError,
  isOrganizationContextRequiredError,
  isStatementNotFoundError,
  isTripNotFoundError,
  isUnauthorizedApiError,
  mapAcceptInviteApiError,
  mapInviteMemberApiError,
  mapMemberActionApiError,
} from "./corporate-errors";

const INVITE_LABELS = {
  fullNameTooShort: "Name too short",
  fullNameTooLong: "Name too long",
  fullNameInvalidChars: "Name has invalid characters",
  invalidEmail: "Invalid email",
  duplicateActive: "Already active",
  duplicatePending: "Already pending",
  duplicateDisabled: "Already disabled",
  invalidRole: "Invalid role",
  demoAccountRestricted: "Demo restricted",
  rateLimited: "Rate limited",
  networkError: "Network error",
  generic: "Generic error",
};

const ACTION_LABELS = {
  lastActiveAdmin: "Last active admin",
  resendCooldown: "Wait before resending",
  emailDeliveryUnavailable: "Email delivery unavailable",
  invalidTransition: "Invalid state",
  memberNotFound: "Member not found",
  demoAccountRestricted: "Demo restricted",
  rateLimited: "Rate limited",
  networkError: "Network error",
  generic: "Generic error",
};

const ACCEPT_LABELS = {
  tokenRequired: "Token required",
  invalidOrExpired: "Invalid or expired",
  emailVerificationRequired: "Verify email first",
  alreadyActive: "Already a member",
  rateLimited: "Rate limited",
  networkError: "Network error",
  generic: "Generic error",
};

describe("corporate-errors", () => {
  it("classifies transport, auth, RBAC, org-context, and not-found predicates accurately", () => {
    expect(isAbortError(new DOMException("Aborted", "AbortError"))).toBe(true);
    expect(
      isUnauthorizedApiError(
        new ApiClientError({
          statusCode: 401,
          code: "UNAUTHORIZED",
          message: "Auth required",
        }),
      ),
    ).toBe(true);
    expect(
      isCorporateMembershipRequiredError(
        new ApiClientError({
          statusCode: 403,
          code: "CORPORATE_MEMBERSHIP_REQUIRED",
          message: "Membership required",
        }),
      ),
    ).toBe(true);
    expect(
      isCorporateAdminRequiredError(
        new ApiClientError({
          statusCode: 403,
          code: "CORPORATE_ADMIN_REQUIRED",
          message: "Admin required",
        }),
      ),
    ).toBe(true);
    expect(
      isOrganizationContextRequiredError(
        new ApiClientError({
          statusCode: 400,
          code: "ORGANIZATION_CONTEXT_REQUIRED",
          message: "Org context required",
        }),
      ),
    ).toBe(true);
    expect(
      isTripNotFoundError(
        new ApiClientError({
          statusCode: 404,
          code: "TRIP_NOT_FOUND",
          message: "Missing",
        }),
      ),
    ).toBe(true);
    expect(
      isStatementNotFoundError(
        new ApiClientError({
          statusCode: 404,
          code: "STATEMENT_NOT_FOUND",
          message: "Missing",
        }),
      ),
    ).toBe(true);
  });

  it("maps invite member backend codes and validation field errors", () => {
    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 409,
          code: "MEMBER_ALREADY_ACTIVE",
          message: "Active",
        }),
        INVITE_LABELS,
      ),
    ).toEqual({
      fieldErrors: { email: INVITE_LABELS.duplicateActive },
      formError: null,
    });

    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 409,
          code: "MEMBER_ALREADY_PENDING",
          message: "Pending",
        }),
        INVITE_LABELS,
      ),
    ).toEqual({
      fieldErrors: { email: INVITE_LABELS.duplicatePending },
      formError: null,
    });

    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 409,
          code: "MEMBER_ALREADY_DISABLED",
          message: "Disabled",
        }),
        INVITE_LABELS,
      ),
    ).toEqual({
      fieldErrors: { email: INVITE_LABELS.duplicateDisabled },
      formError: null,
    });

    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: ["Full name is too long"],
            email: ["Invalid email"],
            role: ["Invalid enum"],
          },
        }),
        INVITE_LABELS,
      ),
    ).toEqual({
      fieldErrors: {
        fullName: INVITE_LABELS.fullNameTooLong,
        email: INVITE_LABELS.invalidEmail,
        role: INVITE_LABELS.invalidRole,
      },
      formError: null,
    });

    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: [
              "Full name can contain only letters, spaces, hyphens, and apostrophes",
            ],
          },
        }),
        INVITE_LABELS,
      ),
    ).toEqual({
      fieldErrors: { fullName: INVITE_LABELS.fullNameInvalidChars },
      formError: null,
    });

    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many",
        }),
        INVITE_LABELS,
      ),
    ).toEqual({ fieldErrors: {}, formError: INVITE_LABELS.rateLimited });
  });

  it("maps member mutation errors and signals refetch on stale-state conflicts", () => {
    expect(
      mapMemberActionApiError(
        new ApiClientError({
          statusCode: 409,
          code: "LAST_ACTIVE_ADMIN",
          message: "Last admin",
        }),
        ACTION_LABELS,
      ),
    ).toEqual({ message: ACTION_LABELS.lastActiveAdmin, shouldRefetch: true });

    expect(
      mapMemberActionApiError(
        new ApiClientError({
          statusCode: 429,
          code: "INVITE_RESEND_COOLDOWN",
          message: "Cooldown",
        }),
        ACTION_LABELS,
      ),
    ).toEqual({ message: ACTION_LABELS.resendCooldown, shouldRefetch: false });

    expect(
      mapMemberActionApiError(
        new ApiClientError({
          statusCode: 503,
          code: "EMAIL_DELIVERY_UNAVAILABLE",
          message: "Unable to send email right now. Please try again shortly.",
        }),
        ACTION_LABELS,
      ),
    ).toEqual({
      message: ACTION_LABELS.emailDeliveryUnavailable,
      shouldRefetch: false,
    });

    expect(
      mapMemberActionApiError(
        new ApiClientError({
          statusCode: 409,
          code: "INVALID_MEMBER_TRANSITION",
          message: "Transition",
        }),
        ACTION_LABELS,
      ),
    ).toEqual({
      message: ACTION_LABELS.invalidTransition,
      shouldRefetch: true,
    });

    expect(
      mapMemberActionApiError(
        new ApiClientError({
          statusCode: 404,
          code: "MEMBER_NOT_FOUND",
          message: "Not found",
        }),
        ACTION_LABELS,
      ),
    ).toEqual({ message: ACTION_LABELS.memberNotFound, shouldRefetch: true });

    expect(
      mapInviteMemberApiError(
        new ApiClientError({
          statusCode: 403,
          code: "DEMO_ACCOUNT_RESTRICTED",
          message: "Restricted",
        }),
        INVITE_LABELS,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: INVITE_LABELS.demoAccountRestricted,
    });

    expect(
      mapMemberActionApiError(
        new ApiClientError({
          statusCode: 403,
          code: "DEMO_ACCOUNT_RESTRICTED",
          message: "Restricted",
        }),
        ACTION_LABELS,
      ),
    ).toEqual({
      message: ACTION_LABELS.demoAccountRestricted,
      shouldRefetch: false,
    });
  });

  it("maps accept invitation errors accurately", () => {
    expect(
      mapAcceptInviteApiError(
        new ApiClientError({
          statusCode: 400,
          code: "INVALID_OR_EXPIRED_INVITE",
          message: "Invalid",
        }),
        ACCEPT_LABELS,
      ),
    ).toEqual({
      fieldError: ACCEPT_LABELS.invalidOrExpired,
      formError: null,
      isAlreadyActive: false,
    });

    expect(
      mapAcceptInviteApiError(
        new ApiClientError({
          statusCode: 403,
          code: "EMAIL_VERIFICATION_REQUIRED",
          message: "Verify email",
        }),
        ACCEPT_LABELS,
      ),
    ).toEqual({
      fieldError: null,
      formError: ACCEPT_LABELS.emailVerificationRequired,
      isAlreadyActive: false,
    });

    expect(
      mapAcceptInviteApiError(
        new ApiClientError({
          statusCode: 409,
          code: "MEMBER_ALREADY_ACTIVE",
          message: "Active",
        }),
        ACCEPT_LABELS,
      ),
    ).toEqual({
      fieldError: null,
      formError: ACCEPT_LABELS.alreadyActive,
      isAlreadyActive: true,
    });
  });
});
