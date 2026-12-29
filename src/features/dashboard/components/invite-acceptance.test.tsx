// @vitest-environment jsdom

import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import type * as CorporateMembersApiModule from "@/lib/api/corporate-members";
import en from "../../../../messages/en.json";
import {
  buildMembership,
  TEST_ORG_ADMIN_ID,
  TEST_USER_ID,
} from "../model/testing/builders";
import { InviteAcceptance } from "./invite-acceptance";
import { CorporateWorkspaceProvider } from "./workspace-context";

const labels = en.dashboard.acceptInvite;
const VALID_TOKEN = "a".repeat(64);

const {
  mockAcceptCorporateInvitation,
  mockRefreshSession,
  mockReplace,
  mockRouter,
  mockSessionState,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockAcceptCorporateInvitation: vi.fn(),
    mockRefreshSession: vi.fn().mockResolvedValue(null),
    mockReplace: replace,
    mockRouter: { replace },
    mockSessionState: {
      status: "authenticated" as "authenticated" | "unauthenticated",
    },
  };
});

vi.mock("@/lib/api/corporate-members", async (importOriginal) => {
  const actual = await importOriginal<typeof CorporateMembersApiModule>();
  return {
    ...actual,
    acceptCorporateInvitation: mockAcceptCorporateInvitation,
  };
});

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => {
    const user: AuthUser | null =
      mockSessionState.status === "authenticated"
        ? {
            id: TEST_USER_ID,
            email: "salma.elsayed@nukhba.example",
            fullName: "Salma El-Sayed",
            phone: null,
            emailVerified: true,
            emailVerifiedAt: "2026-11-01T09:00:00.000Z",
            createdAt: "2026-11-01T09:00:00.000Z",
            memberships: [],
          }
        : null;
    return {
      user,
      status: mockSessionState.status,
      memberships: [],
      hasCorporateAccess: false,
      refreshSession: mockRefreshSession,
      setAuthenticatedUser: vi.fn(),
      clearSessionIfMatches: vi.fn().mockReturnValue(true),
      signOut: vi.fn().mockResolvedValue(true),
    };
  },
}));

vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => mockRouter,
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  mockSessionState.status = "authenticated";
  mockAcceptCorporateInvitation.mockReset();
  mockRefreshSession.mockReset();
  mockRefreshSession.mockResolvedValue(null);
  mockReplace.mockReset();
  window.history.replaceState(null, "", "/en/dashboard/accept-invite");
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAcceptInvite() {
  return render(
    <CorporateWorkspaceProvider>
      <InviteAcceptance labels={labels} />
    </CorporateWorkspaceProvider>,
  );
}

describe("InviteAcceptance", () => {
  it("prompts unauthenticated visitors to sign in or create an account without calling the API", () => {
    mockSessionState.status = "unauthenticated";
    const { container } = renderAcceptInvite();

    expect(
      container.querySelector("[data-invite-accept-auth-required]"),
    ).not.toBeNull();
    expect(
      screen.getByRole("link", { name: labels.signInAction }),
    ).toHaveAttribute("href", "/login");
    expect(
      screen.getByRole("link", { name: labels.signUpAction }),
    ).toHaveAttribute("href", "/signup");
    expect(mockAcceptCorporateInvitation).not.toHaveBeenCalled();
  });

  it("hydrates one-shot ?token= from URL, scrubs it via history.replaceState, and accepts cleanly", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    window.history.replaceState(
      null,
      "",
      `/en/dashboard/accept-invite?token=${VALID_TOKEN}`,
    );

    mockAcceptCorporateInvitation.mockResolvedValueOnce({
      membership: buildMembership({
        organizationId: TEST_ORG_ADMIN_ID,
        role: "employee",
      }),
    });

    const { container } = renderAcceptInvite();

    const input = container.querySelector<HTMLInputElement>(
      "[data-invite-token-input]",
    )!;
    await waitFor(() => {
      expect(input.value).toBe(VALID_TOKEN);
    });
    expect(window.location.search).toBe("");
    expect(setItem).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector("[data-invite-accept-submit]")!);

    await waitFor(() => {
      expect(mockAcceptCorporateInvitation).toHaveBeenCalledWith({
        token: VALID_TOKEN,
      });
      expect(mockRefreshSession).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("validates required token client-side and maps backend error codes accurately", async () => {
    mockAcceptCorporateInvitation
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          code: "INVALID_OR_EXPIRED_INVITE",
          message: "Invalid",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 403,
          code: "EMAIL_VERIFICATION_REQUIRED",
          message: "Verify email",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 409,
          code: "MEMBER_ALREADY_ACTIVE",
          message: "Active",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many",
        }),
      );

    const { container } = renderAcceptInvite();
    const input = container.querySelector<HTMLInputElement>(
      "[data-invite-token-input]",
    )!;
    const submit = container.querySelector("[data-invite-accept-submit]")!;

    fireEvent.click(submit);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(labels.errors.tokenRequired)).toBeVisible();
    expect(mockAcceptCorporateInvitation).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "bad-token" } });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(screen.getByText(labels.errors.invalidOrExpired)).toBeVisible();
    });

    fireEvent.change(input, { target: { value: VALID_TOKEN } });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(
        screen.getByText(labels.errors.emailVerificationRequired),
      ).toBeVisible();
    });

    fireEvent.click(submit);
    await waitFor(() => {
      expect(screen.getByText(labels.errors.alreadyActive)).toBeVisible();
      expect(
        container.querySelector("[data-invite-accept-dashboard-link]"),
      ).toHaveAttribute("href", "/dashboard");
    });

    fireEvent.click(submit);
    await waitFor(() => {
      expect(screen.getByText(labels.errors.rateLimited)).toBeVisible();
    });
  });
});
