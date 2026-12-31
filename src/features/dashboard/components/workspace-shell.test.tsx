// @vitest-environment jsdom

import type * as NextNavigationModule from "next/navigation";
import type { ReactNode } from "react";
import type * as BookingModule from "@/features/booking";
import type { ActiveOrganizationMembership, AuthUser } from "@/lib/api/auth";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { useCorporateWorkspace } from "./workspace-context";
import { WorkspaceShell } from "./workspace-shell";

const ORG_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const ORG_EMPLOYEE_ID = "22222222-2222-4222-8222-222222222222";

const ADMIN_MEMBERSHIP: ActiveOrganizationMembership = {
  memberId: "33333333-3333-4333-8333-333333333333",
  organizationId: ORG_ADMIN_ID,
  organizationName: "Nukhba Executive Group",
  role: "admin",
  status: "active",
  joinedAt: "2026-11-01T09:00:00.000Z",
};

const EMPLOYEE_MEMBERSHIP: ActiveOrganizationMembership = {
  memberId: "44444444-4444-4444-8444-444444444444",
  organizationId: ORG_EMPLOYEE_ID,
  organizationName: "Cairo Meridian Holdings",
  role: "employee",
  status: "active",
  joinedAt: "2026-11-10T09:00:00.000Z",
};

const {
  mockClearBookingHandoff,
  mockStageBookingHandoff,
  mockReplace,
  mockRouter,
  mockSignOut,
  mockClearSignOutError,
  mockRefreshSession,
  mockState,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockClearBookingHandoff: vi.fn(),
    mockStageBookingHandoff: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
    mockSignOut: vi.fn().mockResolvedValue(true),
    mockClearSignOutError: vi.fn(),
    mockRefreshSession: vi.fn().mockResolvedValue(null),
    mockState: {
      pathname: "/dashboard",
      status: "authenticated" as
        "loading" | "authenticated" | "unauthenticated" | "error",
      memberships: [
        {
          memberId: "33333333-3333-4333-8333-333333333333",
          organizationId: "11111111-1111-4111-8111-111111111111",
          organizationName: "Nukhba Executive Group",
          role: "admin",
          status: "active",
          joinedAt: "2026-11-01T09:00:00.000Z",
        },
      ] as ActiveOrganizationMembership[],
      signOutError: false,
    },
  };
});

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => {
    const user: AuthUser | null =
      mockState.status === "authenticated"
        ? {
            id: "99999999-9999-4999-8999-999999999999",
            email: "layla@nukhba.example",
            fullName: "Layla Mansour",
            phone: null,
            emailVerified: true,
            emailVerifiedAt: "2026-11-01T09:00:00.000Z",
            createdAt: "2026-11-01T09:00:00.000Z",
            memberships: mockState.memberships,
          }
        : null;
    return {
      user,
      status: mockState.status,
      memberships: user ? mockState.memberships : [],
      hasCorporateAccess: Boolean(user && mockState.memberships.length > 0),
      signOut: mockSignOut,
      refreshSession: mockRefreshSession,
      signOutError: mockState.signOutError,
      clearSignOutError: mockClearSignOutError,
    };
  },
}));

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return {
    ...actual,
    clearBookingHandoff: mockClearBookingHandoff,
    stageBookingHandoff: mockStageBookingHandoff,
  };
});

vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NextNavigationModule>();
  return {
    ...actual,
    useSearchParams: () => new URLSearchParams(),
  };
});

vi.mock("@/lib/i18n/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NavigationModule>();
  return {
    ...actual,
    usePathname: () => mockState.pathname,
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
  };
});

function WorkspaceContextProbe() {
  const ctx = useCorporateWorkspace();
  return (
    <div data-testid="ctx-probe">
      <span data-testid="ctx-org-id">{ctx.organizationId ?? "none"}</span>
      <span data-testid="ctx-header-org">
        {ctx.requestOrganizationId ?? "auto"}
      </span>
      <span data-testid="ctx-role">{ctx.role ?? "none"}</span>
    </div>
  );
}

beforeEach(() => {
  mockState.pathname = "/dashboard";
  mockState.status = "authenticated";
  mockState.memberships = [ADMIN_MEMBERSHIP];
  mockState.signOutError = false;
  mockClearBookingHandoff.mockClear();
  mockStageBookingHandoff.mockClear();
  mockReplace.mockClear();
  mockSignOut.mockReset();
  mockSignOut.mockResolvedValue(true);
  mockClearSignOutError.mockClear();
  mockRefreshSession.mockReset();
  mockRefreshSession.mockResolvedValue(null);
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

function renderShell(children: ReactNode = <WorkspaceContextProbe />) {
  return render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <WorkspaceShell
        brand="MASAR"
        labels={en.dashboard.shell}
        languageLabel={en.languageSwitcher.label}
        locale="en"
        signOutFailedLabel={en.auth.errors.signOutFailed}
      >
        {children}
      </WorkspaceShell>
    </NextIntlClientProvider>,
  );
}

describe("WorkspaceShell", () => {
  it("renders a loading skeleton shell while session hydration is in progress", () => {
    mockState.status = "loading";
    const { container } = renderShell();

    expect(
      container.querySelector("[data-workspace-auth-loading]"),
    ).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      en.dashboard.shell.checkingSession,
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("renders AuthSessionUnavailable with a working Retry button on session error without redirecting", () => {
    mockState.status = "error";
    const { container } = renderShell();

    expect(container.querySelector("[data-workspace-auth-loading]")).toBeNull();
    expect(
      container.querySelector("[data-workspace-auth-error]"),
    ).not.toBeNull();
    expect(
      container.querySelector("[data-auth-session-error]"),
    ).toHaveTextContent(en.dashboard.shell.sessionUnavailable);
    expect(screen.queryByTestId("ctx-probe")).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: en.dashboard.shell.sessionRetry }),
    );
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
  });

  it("redirects unauthenticated visitors to /login without rendering workspace chrome", async () => {
    mockState.status = "unauthenticated";
    const { container } = renderShell();

    expect(container.querySelector("[data-workspace-shell]")).toBeNull();
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("exempts /dashboard/accept-invite from unauthenticated redirect and NoCorporateAccessState", () => {
    mockState.pathname = "/dashboard/accept-invite";
    mockState.status = "unauthenticated";
    const unauthView = renderShell(<p>Accept invite form</p>);
    expect(screen.getByText("Accept invite form")).toBeVisible();
    expect(mockReplace).not.toHaveBeenCalled();
    unauthView.unmount();

    mockState.status = "authenticated";
    mockState.memberships = [];
    renderShell(<p>Accept invite form</p>);
    expect(screen.getByText("Accept invite form")).toBeVisible();
    expect(
      document.querySelector("[data-corporate-no-access]"),
    ).not.toBeInTheDocument();
  });

  it("renders NoCorporateAccessState when an authenticated user has zero active memberships", () => {
    mockState.memberships = [];
    const { container } = renderShell();

    expect(
      container.querySelector("[data-corporate-no-access]"),
    ).not.toBeNull();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: en.dashboard.shell.noAccess.title,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: en.dashboard.shell.noAccess.acceptInvite,
      }),
    ).toHaveAttribute("href", "/dashboard/accept-invite");
    expect(
      screen.getByRole("link", {
        name: en.dashboard.shell.noAccess.personalAccount,
      }),
    ).toHaveAttribute("href", "/account");
    expect(container.querySelector("[data-workspace-nav-item]")).toBeNull();
  });

  it("renders single-org admin navigation, omits org switcher and X-Organization-Id, and exposes Personal Account link", () => {
    const { container } = renderShell();

    expect(screen.getByText("Welcome, Nukhba Executive Group")).toBeVisible();
    expect(screen.getByText(/Monthly overview/)).toBeVisible();
    expect(
      container.querySelectorAll("[data-workspace-nav-item]"),
    ).toHaveLength(4);
    expect(container.querySelector("[data-org-switcher]")).toBeNull();
    expect(screen.getByTestId("ctx-header-org")).toHaveTextContent("auto");
    expect(screen.getByTestId("ctx-role")).toHaveTextContent("admin");
    expect(
      container.querySelector("[data-workspace-personal-link]"),
    ).toHaveAttribute("href", "/account");
    expect(container.querySelector("[data-role-option]")).toBeNull();
  });

  it("stages live organization metadata in booking handoff on Create new trip", () => {
    const { container } = renderShell();
    const createTrip = container.querySelector("[data-create-trip]")!;
    fireEvent.click(createTrip);

    expect(mockStageBookingHandoff).toHaveBeenCalledWith({
      kind: "corporate",
      organizationId: ORG_ADMIN_ID,
      organizationName: "Nukhba Executive Group",
    });
  });

  it("narrows navigation to two items for single-org employee membership", () => {
    mockState.memberships = [EMPLOYEE_MEMBERSHIP];
    const { container } = renderShell();

    expect(screen.getByText("Welcome, Cairo Meridian Holdings")).toBeVisible();
    expect(
      container.querySelectorAll("[data-workspace-nav-item]"),
    ).toHaveLength(2);
    expect(
      container.querySelector("[data-workspace-nav-item='expenses']"),
    ).toBeNull();
    expect(
      container.querySelector("[data-workspace-nav-item='members']"),
    ).toBeNull();
    expect(
      container.querySelector("[data-workspace-role-badge]"),
    ).toHaveTextContent(en.dashboard.shell.roleEmployee);
  });

  it("shows the dark-surface organization switcher for multi-org users, sends X-Organization-Id, and writes nothing to storage", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    mockState.memberships = [ADMIN_MEMBERSHIP, EMPLOYEE_MEMBERSHIP];
    const { container } = renderShell();

    const switcher = container.querySelector<HTMLSelectElement>(
      "aside [data-org-switcher]",
    )!;
    expect(switcher).not.toBeNull();
    expect(switcher.value).toBe(ORG_ADMIN_ID);
    expect(screen.getByTestId("ctx-header-org")).toHaveTextContent(
      ORG_ADMIN_ID,
    );
    expect(
      container.querySelectorAll("aside [data-workspace-nav-item]"),
    ).toHaveLength(4);

    fireEvent.change(switcher, { target: { value: ORG_EMPLOYEE_ID } });

    expect(screen.getByText("Welcome, Cairo Meridian Holdings")).toBeVisible();
    expect(screen.getByTestId("ctx-header-org")).toHaveTextContent(
      ORG_EMPLOYEE_ID,
    );
    expect(screen.getByTestId("ctx-role")).toHaveTextContent("employee");
    expect(
      container.querySelectorAll("aside [data-workspace-nav-item]"),
    ).toHaveLength(2);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("shows route-specific neutral subtitles for trips, expenses, and members", () => {
    mockState.pathname = "/dashboard/trips";
    const tripsView = renderShell();
    expect(screen.getByText(en.dashboard.shell.tripsSubtitle)).toBeVisible();
    tripsView.unmount();

    mockState.pathname = "/dashboard/expenses/STM-2026-12";
    const expenseView = renderShell();
    expect(screen.getByText(en.dashboard.shell.expensesSubtitle)).toBeVisible();
    expenseView.unmount();

    mockState.pathname = "/dashboard/members";
    renderShell();
    expect(screen.getByText(en.dashboard.shell.membersSubtitle)).toBeVisible();
  });

  it("awaits signOut, clears corporate context, and redirects to /login on success", async () => {
    renderShell();

    fireEvent.click(
      screen.getByRole("button", { name: en.dashboard.shell.signOut }),
    );

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
      expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("stays on the dashboard and renders a localized alert when signOut fails", async () => {
    mockSignOut.mockResolvedValueOnce(false);
    mockState.signOutError = true;
    renderShell();

    fireEvent.click(
      screen.getByRole("button", { name: en.dashboard.shell.signOut }),
    );

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockClearBookingHandoff).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.auth.errors.signOutFailed,
    );
  });
});
