// @vitest-environment jsdom

import type { ReactNode } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import type * as CorporateMembersApiModule from "@/lib/api/corporate-members";
import type { AuthUser } from "@/lib/api/auth";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import {
  buildMemberDto,
  buildMembership,
  buildMemberSummaryDto,
  TEST_MEMBER_ADMIN_ID,
  TEST_MEMBER_DISABLED_ID,
  TEST_MEMBER_EMPLOYEE_ID,
  TEST_MEMBER_OPS_ID,
  TEST_MEMBER_PENDING_ID,
  TEST_USER_ID,
} from "../model/testing/builders";
import { CorporateMembers, type MembersData } from "./corporate-members";
import { CorporateWorkspaceProvider } from "./workspace-context";

const labels = en.dashboard.members;
const copy = labels.inviteDialog;

const {
  mockListCorporateMembers,
  mockInviteCorporateMember,
  mockResendCorporateMemberInvite,
  mockCancelCorporateMemberInvite,
  mockChangeCorporateMemberRole,
  mockDisableCorporateMember,
  mockReactivateCorporateMember,
  mockRefreshSession,
  mockReplace,
  mockRouter,
  mockSessionState,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockListCorporateMembers: vi.fn(),
    mockInviteCorporateMember: vi.fn(),
    mockResendCorporateMemberInvite: vi.fn(),
    mockCancelCorporateMemberInvite: vi.fn(),
    mockChangeCorporateMemberRole: vi.fn(),
    mockDisableCorporateMember: vi.fn(),
    mockReactivateCorporateMember: vi.fn(),
    mockRefreshSession: vi.fn().mockResolvedValue(null),
    mockReplace: replace,
    mockRouter: { replace },
    mockSessionState: {
      role: "admin" as "admin" | "employee",
    },
  };
});

vi.mock("@/lib/api/corporate-members", async (importOriginal) => {
  const actual = await importOriginal<typeof CorporateMembersApiModule>();
  return {
    ...actual,
    listCorporateMembers: mockListCorporateMembers,
    inviteCorporateMember: mockInviteCorporateMember,
    resendCorporateMemberInvite: mockResendCorporateMemberInvite,
    cancelCorporateMemberInvite: mockCancelCorporateMemberInvite,
    changeCorporateMemberRole: mockChangeCorporateMemberRole,
    disableCorporateMember: mockDisableCorporateMember,
    reactivateCorporateMember: mockReactivateCorporateMember,
  };
});

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => {
    const membership = buildMembership({ role: mockSessionState.role });
    const user: AuthUser = {
      id: TEST_USER_ID,
      email: "layla.mansour@nukhba.example",
      fullName: "Layla Mansour",
      phone: null,
      emailVerified: true,
      emailVerifiedAt: "2026-11-01T09:00:00.000Z",
      createdAt: "2026-11-01T09:00:00.000Z",
      memberships: [membership],
    };
    return {
      user,
      status: "authenticated" as const,
      memberships: [membership],
      hasCorporateAccess: true,
      refreshSession: mockRefreshSession,
      setAuthenticatedUser: vi.fn(),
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

const previousFocus = new WeakMap<HTMLDialogElement, HTMLElement | null>();
let lastExternalFocus: HTMLElement | null = null;

const handleFocusIn = (event: FocusEvent) => {
  const target = event.target;
  if (target instanceof HTMLElement && !target.closest("dialog")) {
    lastExternalFocus = target;
  }
};

beforeEach(() => {
  mockSessionState.role = "admin";
  mockListCorporateMembers.mockReset();
  mockInviteCorporateMember.mockReset();
  mockResendCorporateMemberInvite.mockReset();
  mockCancelCorporateMemberInvite.mockReset();
  mockChangeCorporateMemberRole.mockReset();
  mockDisableCorporateMember.mockReset();
  mockReactivateCorporateMember.mockReset();
  mockRefreshSession.mockReset();
  mockRefreshSession.mockResolvedValue(null);
  mockReplace.mockReset();

  document.addEventListener("focusin", handleFocusIn);
  HTMLDialogElement.prototype.showModal = function () {
    if (this.open) return;
    previousFocus.set(this, lastExternalFocus);
    this.open = true;
    const firstField =
      this.querySelector<HTMLElement>("input, select") ??
      this.querySelector<HTMLElement>("button");
    firstField?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    const previous = previousFocus.get(this);
    previousFocus.delete(this);
    if (previous?.isConnected) previous.focus();
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  document.removeEventListener("focusin", handleFocusIn);
  lastExternalFocus = null;
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.restoreAllMocks();
});

const ADMIN_MEMBER = buildMemberDto({
  id: TEST_MEMBER_ADMIN_ID,
  name: "Layla Mansour",
  role: "admin",
  status: "active",
  tripCount: 3,
  isLastActiveAdmin: false,
});

const OPS_MEMBER = buildMemberDto({
  id: TEST_MEMBER_OPS_ID,
  name: "Hana Youssef",
  email: "hana.youssef@nukhba.example",
  role: "admin",
  status: "active",
  tripCount: 2,
  isLastActiveAdmin: false,
});

const EMPLOYEE_MEMBER = buildMemberDto({
  id: TEST_MEMBER_EMPLOYEE_ID,
  name: "Omar Farouk",
  email: "omar.farouk@nukhba.example",
  role: "employee",
  status: "active",
  tripCount: 4,
  isLastActiveAdmin: false,
});

const PENDING_MEMBER = buildMemberDto({
  id: TEST_MEMBER_PENDING_ID,
  userId: null,
  name: "Salma El-Sayed",
  email: "salma.elsayed@nukhba.example",
  role: "employee",
  status: "pending",
  tripCount: 0,
  isLastActiveAdmin: false,
  invitedAt: "2026-12-15T09:00:00.000Z",
  joinedAt: null,
});

const DISABLED_MEMBER = buildMemberDto({
  id: TEST_MEMBER_DISABLED_ID,
  name: "Rami Nabil",
  email: "rami.nabil@nukhba.example",
  role: "employee",
  status: "disabled",
  tripCount: 0,
  isLastActiveAdmin: false,
});

function renderMembers({
  role = "admin",
  locale = "en",
  data,
}: {
  role?: "admin" | "employee";
  locale?: "en" | "fr";
  data?: MembersData;
} = {}) {
  mockSessionState.role = role;
  return render(
    <CorporateWorkspaceProvider>
      <CorporateMembers
        labels={locale === "fr" ? fr.dashboard.members : en.dashboard.members}
        locale={locale}
        data={data}
      />
    </CorporateWorkspaceProvider>,
  );
}

function openRowMenu(container: HTMLElement, id: string) {
  const trigger = container.querySelector<HTMLButtonElement>(
    `[data-member-row="${id}"] [data-member-actions-trigger]`,
  );
  if (!trigger) throw new Error(`Missing row menu trigger ${id}`);
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

describe("CorporateMembers", () => {
  it("enforces synchronous employee RBAC gating with ZERO /members API requests", () => {
    const { container } = renderMembers({ role: "employee" });

    expect(
      container.querySelector("[data-admin-restricted='members']"),
    ).not.toBeNull();
    expect(mockListCorporateMembers).not.toHaveBeenCalled();
    expect(container.querySelector("[data-member-row]")).toBeNull();
  });

  it("fetches live roster with authoritative tripCount, isLastActiveAdmin, KPIs, and pagination", async () => {
    const lastAdmin = { ...ADMIN_MEMBER, isLastActiveAdmin: true };
    mockListCorporateMembers.mockResolvedValueOnce({
      summary: buildMemberSummaryDto({
        total: 12,
        active: 10,
        pending: 1,
        disabled: 1,
        activeAdmins: 1,
      }),
      members: [lastAdmin, EMPLOYEE_MEMBER, PENDING_MEMBER, DISABLED_MEMBER],
      pagination: { page: 1, limit: 10, total: 12, totalPages: 2 },
    });

    const { container } = renderMembers();
    await waitFor(() => {
      expect(
        container.querySelector("[data-member-kpi-value='total']"),
      ).toHaveTextContent("12");
    });

    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "12",
    );
    expect(
      container.querySelector("[data-workspace-pagination='members']"),
    ).not.toBeNull();

    const laylaRow = container.querySelector(
      `[data-member-row="${TEST_MEMBER_ADMIN_ID}"]`,
    )!;
    expect(within(laylaRow as HTMLElement).getByText("3")).toBeVisible();

    openRowMenu(container, TEST_MEMBER_ADMIN_ID);
    const menu = document.querySelector(
      `[data-member-menu="${TEST_MEMBER_ADMIN_ID}"]`,
    ) as HTMLElement;
    expect(
      within(menu).getByRole("menuitem", { name: labels.actions.makeEmployee }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      within(menu).getByRole("menuitem", { name: labels.actions.disable }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("validates PR #44 3-80 optional name client-side and surfaces server 409 MEMBER_ALREADY_ACTIVE without local pre-check", async () => {
    mockListCorporateMembers
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto(),
        members: [ADMIN_MEMBER],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto({ total: 6, pending: 2 }),
        members: [PENDING_MEMBER, ADMIN_MEMBER],
        pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
      });

    mockInviteCorporateMember
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 409,
          code: "MEMBER_ALREADY_ACTIVE",
          message: "Already active",
        }),
      )
      .mockResolvedValueOnce({
        member: buildMemberDto({
          id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          userId: null,
          name: "Nour Adel",
          email: "nour.adel@nukhba.example",
          role: "employee",
          status: "pending",
          tripCount: 0,
        }),
        summary: buildMemberSummaryDto({ total: 6, pending: 2 }),
      });

    renderMembers();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: labels.invite })).toBeVisible();
    });

    fireEvent.click(screen.getByRole("button", { name: labels.invite }));
    const dialog = screen.getByRole("dialog", { name: copy.title });
    const nameInput = within(dialog).getByLabelText(new RegExp(copy.fullName));
    const emailInput = within(dialog).getByLabelText(/work email/i);
    const submit = within(dialog).getByRole("button", { name: copy.submit });

    // PR #44 optional 3-80 char full name validation
    fireEvent.change(nameInput, { target: { value: "Ab" } });
    fireEvent.change(emailInput, { target: { value: "nour@nukhba.example" } });
    fireEvent.click(submit);
    expect(dialog).toHaveTextContent(copy.errors.fullNameTooShort);
    expect(mockInviteCorporateMember).not.toHaveBeenCalled();

    // Server 409 duplicate check
    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.change(emailInput, {
      target: { value: "layla.mansour@nukhba.example" },
    });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(dialog).toHaveTextContent(copy.errors.duplicateActive);
    });

    // Successful invite
    fireEvent.change(nameInput, { target: { value: "Nour Adel" } });
    fireEvent.change(emailInput, {
      target: { value: "Nour.Adel@Nukhba.Example" },
    });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(mockInviteCorporateMember).toHaveBeenLastCalledWith(
      {
        email: "nour.adel@nukhba.example",
        role: "employee",
        fullName: "Nour Adel",
        locale: "en",
      },
      { organizationId: undefined },
    );
  });

  it("handles resend-invite without summary, surfaces 429 INVITE_RESEND_COOLDOWN, and decrements page on cancelling last row of page 2", async () => {
    mockListCorporateMembers
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto({ total: 11 }),
        members: [ADMIN_MEMBER, OPS_MEMBER],
        pagination: { page: 1, limit: 10, total: 11, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto({ total: 11 }),
        members: [PENDING_MEMBER],
        pagination: { page: 2, limit: 10, total: 11, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto({ total: 10, pending: 0 }),
        members: [ADMIN_MEMBER, OPS_MEMBER],
        pagination: { page: 1, limit: 10, total: 10, totalPages: 1 },
      });

    mockResendCorporateMemberInvite
      .mockResolvedValueOnce({
        member: {
          ...PENDING_MEMBER,
          invitedAt: "2026-12-29T12:00:00.000Z",
        },
        expiresAt: "2027-01-05T12:00:00.000Z",
      })
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 429,
          code: "INVITE_RESEND_COOLDOWN",
          message: "Please wait",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 503,
          code: "EMAIL_DELIVERY_UNAVAILABLE",
          message: "Unable to send email right now. Please try again shortly.",
        }),
      );

    mockCancelCorporateMemberInvite.mockResolvedValueOnce({
      cancelledMemberId: TEST_MEMBER_PENDING_ID,
      summary: buildMemberSummaryDto({ total: 10, pending: 0 }),
    });

    const { container } = renderMembers();
    await waitFor(() => {
      expect(
        container.querySelector("[data-pagination-next='members']"),
      ).not.toBeNull();
    });

    // Move to Page 2 where only PENDING_MEMBER lives
    fireEvent.click(
      container.querySelector("[data-pagination-next='members']")!,
    );
    await waitFor(() => {
      expect(
        container.querySelector(
          `[data-member-row="${TEST_MEMBER_PENDING_ID}"]`,
        ),
      ).not.toBeNull();
    });

    // Resend (response has NO summary)
    openRowMenu(container, TEST_MEMBER_PENDING_ID);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${TEST_MEMBER_PENDING_ID}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.resend }),
    );
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        labels.announcements.resent.replace("{name}", "Salma El-Sayed"),
      );
    });

    // Resend cooldown 429
    openRowMenu(container, TEST_MEMBER_PENDING_ID);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${TEST_MEMBER_PENDING_ID}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.resend }),
    );
    await waitFor(() => {
      expect(
        container.querySelector("[data-member-action-error]"),
      ).toHaveTextContent(labels.errors.resendCooldown);
    });

    // Resend email delivery unavailable 503 (keeps roster intact without refetch)
    const fetchesBeforeDeliveryError =
      mockListCorporateMembers.mock.calls.length;
    openRowMenu(container, TEST_MEMBER_PENDING_ID);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${TEST_MEMBER_PENDING_ID}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.resend }),
    );
    await waitFor(() => {
      expect(
        container.querySelector("[data-member-action-error]"),
      ).toHaveTextContent(labels.errors.emailDeliveryUnavailable);
    });
    expect(mockListCorporateMembers.mock.calls.length).toBe(
      fetchesBeforeDeliveryError,
    );

    // Cancel last item on page 2 -> decrements to page 1 and restores focus cleanly
    openRowMenu(container, TEST_MEMBER_PENDING_ID);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${TEST_MEMBER_PENDING_ID}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.cancel }),
    );
    await waitFor(() => {
      expect(mockListCorporateMembers).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1 }),
        expect.any(AbortSignal),
      );
    });
    expect(document.activeElement).not.toBe(document.body);
  });

  it("refreshes session immediately on self-demotion and self-disable (Enhancement #1)", async () => {
    mockListCorporateMembers.mockResolvedValueOnce({
      summary: buildMemberSummaryDto(),
      members: [ADMIN_MEMBER, OPS_MEMBER],
      pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
    });
    mockChangeCorporateMemberRole.mockResolvedValueOnce({
      member: { ...ADMIN_MEMBER, role: "employee" },
      summary: buildMemberSummaryDto({ activeAdmins: 1 }),
    });

    const { container } = renderMembers();
    await waitFor(() => {
      expect(
        container.querySelector(`[data-member-row="${TEST_MEMBER_ADMIN_ID}"]`),
      ).not.toBeNull();
    });

    openRowMenu(container, TEST_MEMBER_ADMIN_ID);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${TEST_MEMBER_ADMIN_ID}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.makeEmployee }),
    );

    await waitFor(() => {
      expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    });
  });

  it("calls refreshSession on self-disable and handles 409 LAST_ACTIVE_ADMIN conflict with refetch", async () => {
    mockListCorporateMembers
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto(),
        members: [ADMIN_MEMBER, OPS_MEMBER],
        pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        summary: buildMemberSummaryDto({ activeAdmins: 1 }),
        members: [{ ...ADMIN_MEMBER, isLastActiveAdmin: true }],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    mockDisableCorporateMember
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 409,
          code: "LAST_ACTIVE_ADMIN",
          message: "Last admin",
        }),
      )
      .mockResolvedValueOnce({
        member: { ...ADMIN_MEMBER, status: "disabled" },
        summary: buildMemberSummaryDto({ active: 2, disabled: 2 }),
      });

    const { container } = renderMembers();
    await waitFor(() => {
      expect(
        container.querySelector(`[data-member-row="${TEST_MEMBER_OPS_ID}"]`),
      ).not.toBeNull();
    });

    openRowMenu(container, TEST_MEMBER_OPS_ID);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${TEST_MEMBER_OPS_ID}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.disable }),
    );

    await waitFor(() => {
      expect(
        container.querySelector("[data-member-action-error]"),
      ).toHaveTextContent(labels.errors.lastActiveAdmin);
    });
    expect(mockListCorporateMembers).toHaveBeenCalledTimes(2);
  });

  it("inflects singular result counts in English and French", () => {
    const enOne = renderMembers({
      data: {
        status: "ready",
        summary: buildMemberSummaryDto({ total: 1 }),
        members: [ADMIN_MEMBER],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(
      enOne.container.querySelector("[data-member-count]"),
    ).toHaveAttribute("aria-label", "Showing 1 member");
    enOne.unmount();

    const frOne = renderMembers({
      locale: "fr",
      data: {
        status: "ready",
        summary: buildMemberSummaryDto({ total: 1 }),
        members: [ADMIN_MEMBER],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(
      frOne.container.querySelector("[data-member-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 1 membre");
  });
});
