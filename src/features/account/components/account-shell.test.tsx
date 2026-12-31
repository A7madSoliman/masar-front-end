// @vitest-environment jsdom

import type * as BookingModule from "@/features/booking";
import type * as NextNavigationModule from "next/navigation";
import type * as NavigationModule from "@/lib/i18n/navigation";
import type { AuthSessionValue } from "@/features/auth/session-context";
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { AccountShell } from "./account-shell";
import { useAccountProfile } from "./account-profile-context";

const {
  mockClearBookingHandoff,
  mockPush,
  mockReplace,
  mockRouter,
  mockGetAccountProfile,
  mockUpdateAccountProfile,
  mockState,
} = vi.hoisted(() => {
  const push = vi.fn();
  const replace = vi.fn();
  return {
    mockClearBookingHandoff: vi.fn(),
    mockPush: push,
    mockReplace: replace,
    mockRouter: { push, replace },
    mockGetAccountProfile: vi.fn(),
    mockUpdateAccountProfile: vi.fn(),
    mockState: {
      pathname: "/account",
      session: null as AuthSessionValue | null,
    },
  };
});

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return { ...actual, clearBookingHandoff: mockClearBookingHandoff };
});

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => mockState.session,
}));

vi.mock("@/lib/api/account", () => ({
  getAccountProfile: mockGetAccountProfile,
  updateAccountProfile: mockUpdateAccountProfile,
}));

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

function buildSession(
  overrides: Partial<AuthSessionValue> = {},
): AuthSessionValue {
  return {
    user: {
      id: "usr_1",
      email: "salma@example.com",
      fullName: "Salma Mansour",
      phone: "+201001112222",
      emailVerified: true,
      emailVerifiedAt: "2026-11-01T09:00:00.000Z",
      createdAt: "2026-11-01T09:00:00.000Z",
      memberships: [],
    },
    status: "authenticated",
    authHint: "personal",
    memberships: [],
    hasCorporateAccess: false,
    setAuthenticatedUser: vi.fn(),
    refreshSession: vi.fn().mockResolvedValue(null),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

beforeEach(() => {
  mockState.pathname = "/account";
  mockState.session = buildSession();
  mockClearBookingHandoff.mockClear();
  mockPush.mockClear();
  mockReplace.mockClear();
  mockGetAccountProfile.mockReset();
  mockUpdateAccountProfile.mockReset();
  mockGetAccountProfile.mockResolvedValue({
    profile: {
      id: "usr_1",
      email: "salma@example.com",
      fullName: "Salma Mansour",
      phone: "+201001112222",
      emailVerified: true,
      emailVerifiedAt: "2026-11-01T09:00:00.000Z",
      createdAt: "2026-11-01T09:00:00.000Z",
      hasPassword: true,
      googleLinked: false,
      signInMethods: [
        { id: "email-password", linked: true },
        { id: "google", linked: false },
      ],
      memberships: [],
    },
    summary: {
      totalBookings: 0,
      upcomingBookings: 0,
      completedBookings: 0,
      cancelledBookings: 0,
    },
  });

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

function renderShell(children: ReactNode = <h1>Account content</h1>) {
  return render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <AccountShell
        brand="MASAR"
        labels={en.account.shell}
        languageLabel={en.languageSwitcher.label}
      >
        {children}
      </AccountShell>
    </NextIntlClientProvider>,
  );
}

function ProfileNameUpdater() {
  const { saveProfile } = useAccountProfile();
  return (
    <button
      type="button"
      onClick={() =>
        void saveProfile({
          fullName: "Nour Hassan",
          phone: "+20 100 123 4567",
        })
      }
    >
      Update profile
    </button>
  );
}

describe("AccountShell", () => {
  it("renders a neutral loading skeleton while session hydrates with zero fixture flash", () => {
    mockState.session = buildSession({ user: null, status: "loading" });
    const { container } = renderShell();

    expect(
      container.querySelector("[data-account-auth-loading]"),
    ).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      en.account.shell.checkingSession,
    );
    expect(screen.queryByText("Account content")).toBeNull();
    expect(container).not.toHaveTextContent(/Tarek El-Masry/);
  });

  it("renders AuthSessionUnavailable with a working Retry button on session error without redirecting", () => {
    const refreshSession = vi.fn().mockResolvedValue(null);
    mockState.session = buildSession({
      user: null,
      status: "error",
      refreshSession,
    });
    const { container } = renderShell();

    expect(container.querySelector("[data-account-auth-loading]")).toBeNull();
    expect(container.querySelector("[data-account-auth-error]")).not.toBeNull();
    expect(
      container.querySelector("[data-auth-session-error]"),
    ).toHaveTextContent(en.account.shell.sessionUnavailable);
    expect(screen.queryByText("Account content")).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockGetAccountProfile).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: en.account.shell.sessionRetry }),
    );
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });

  it("redirects unauthenticated visitors cleanly to /login without flashing account UI", async () => {
    mockState.session = buildSession({
      user: null,
      status: "unauthenticated",
    });
    const { container } = renderShell();

    expect(container.querySelector("[data-account-shell]")).toBeNull();
    expect(screen.queryByText("Account content")).toBeNull();
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("renders the personal shell for personal-only users with zero corporate links or role controls", async () => {
    mockState.pathname = "/account";
    const { container } = renderShell();

    expect(
      screen.getByRole("heading", { level: 1, name: "Account content" }),
    ).toBeVisible();
    expect(container.querySelector("[data-account-shell]")).not.toBeNull();
    expect(container.querySelectorAll("[data-account-nav-item]")).toHaveLength(
      3,
    );
    expect(screen.getByText("Welcome, Salma Mansour")).toBeVisible();
    expect(screen.getByText(en.account.shell.overviewSubtitle)).toBeVisible();

    await waitFor(() => {
      expect(mockGetAccountProfile).toHaveBeenCalledTimes(1);
    });

    expect(container.querySelector("[data-account-corporate-link]")).toBeNull();
    expect(container.querySelector("[data-role-option]")).toBeNull();
    expect(container.querySelector("[data-workspace-nav-item]")).toBeNull();
    expect(container).not.toHaveTextContent(
      /Nukhba|Corporate admin|Corporate employee|Simulation role|Tarek El-Masry/,
    );
  });

  it("renders the conditional corporate workspace link strictly when active memberships exist", async () => {
    const memberships = [
      {
        memberId: "mem_1",
        organizationId: "org_1",
        organizationName: "Nukhba Executive Group",
        role: "admin" as const,
        status: "active" as const,
        joinedAt: "2026-11-01T09:00:00.000Z",
      },
    ];
    mockState.session = buildSession({
      user: {
        id: "usr_corp",
        email: "layla@nukhba.example",
        fullName: "Layla Mansour",
        phone: "+201001112201",
        emailVerified: true,
        emailVerifiedAt: "2026-11-01T09:00:00.000Z",
        createdAt: "2026-11-01T09:00:00.000Z",
        memberships,
      },
      memberships,
      hasCorporateAccess: true,
    });
    mockGetAccountProfile.mockResolvedValueOnce({
      profile: {
        id: "usr_corp",
        email: "layla@nukhba.example",
        fullName: "Layla Mansour",
        phone: "+201001112201",
        emailVerified: true,
        emailVerifiedAt: "2026-11-01T09:00:00.000Z",
        createdAt: "2026-11-01T09:00:00.000Z",
        hasPassword: true,
        googleLinked: false,
        signInMethods: [
          { id: "email-password", linked: true },
          { id: "google", linked: false },
        ],
        memberships,
      },
      summary: {
        totalBookings: 0,
        upcomingBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
      },
    });

    const { container } = renderShell();

    const corpLink = container.querySelector(
      "[data-account-corporate-link]",
    ) as HTMLElement;
    expect(corpLink).not.toBeNull();
    expect(corpLink).toHaveAttribute("href", "/dashboard");
    expect(corpLink).toHaveTextContent(en.account.shell.corporateWorkspace);
    expect(container.querySelector("[data-role-option]")).toBeNull();
    expect(container.querySelector("[data-workspace-nav-item]")).toBeNull();
  });

  it("updates topbar greeting and syncs SessionContext after saveProfile", async () => {
    mockUpdateAccountProfile.mockResolvedValueOnce({
      profile: {
        id: "usr_1",
        email: "salma@example.com",
        fullName: "Nour Hassan",
        phone: "+20 100 123 4567",
        emailVerified: true,
        emailVerifiedAt: "2026-11-01T09:00:00.000Z",
        createdAt: "2026-11-01T09:00:00.000Z",
        hasPassword: true,
        googleLinked: false,
        signInMethods: [
          { id: "email-password", linked: true },
          { id: "google", linked: false },
        ],
        memberships: [],
      },
    });

    renderShell(<ProfileNameUpdater />);

    expect(screen.getByText("Welcome, Salma Mansour")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Update profile" }));

    await waitFor(() => {
      expect(screen.getByText("Welcome, Nour Hassan")).toBeVisible();
    });
    expect(mockState.session?.setAuthenticatedUser).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: "Nour Hassan",
        phone: "+20 100 123 4567",
      }),
    );
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("awaits signOut, clears booking handoff, and replaces route with /login", async () => {
    const { container } = renderShell();

    fireEvent.click(
      screen.getByRole("link", { name: en.account.shell.bookNewTrip }),
    );
    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);

    fireEvent.click(
      container.querySelector("[data-account-sign-out]") as HTMLElement,
    );
    await waitFor(() => {
      expect(mockState.session?.signOut).toHaveBeenCalledTimes(1);
      expect(mockClearBookingHandoff).toHaveBeenCalledTimes(2);
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });
});
