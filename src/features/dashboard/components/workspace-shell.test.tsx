// @vitest-environment jsdom

import type * as NextNavigationModule from "next/navigation";
import type { ReactNode } from "react";
import type * as BookingModule from "@/features/booking";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { WorkspaceShell } from "./workspace-shell";

const {
  mockClearBookingHandoff,
  mockReplace,
  mockRouter,
  mockSignOut,
  mockClearSignOutError,
  mockState,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockClearBookingHandoff: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
    mockSignOut: vi.fn().mockResolvedValue(true),
    mockClearSignOutError: vi.fn(),
    mockState: {
      pathname: "/dashboard",
      signOutError: false,
    },
  };
});

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => ({
    signOut: mockSignOut,
    signOutError: mockState.signOutError,
    clearSignOutError: mockClearSignOutError,
  }),
}));

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return { ...actual, clearBookingHandoff: mockClearBookingHandoff };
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

beforeEach(() => {
  mockState.pathname = "/dashboard";
  mockState.signOutError = false;
  mockClearBookingHandoff.mockClear();
  mockReplace.mockClear();
  mockSignOut.mockReset();
  mockSignOut.mockResolvedValue(true);
  mockClearSignOutError.mockClear();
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

function renderShell() {
  return render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <WorkspaceShell
        brand="MASAR"
        labels={en.dashboard.shell}
        languageLabel={en.languageSwitcher.label}
        locale="en"
        signOutFailedLabel={en.auth.errors.signOutFailed}
      >
        <p>Overview content</p>
      </WorkspaceShell>
    </NextIntlClientProvider>,
  );
}

describe("WorkspaceShell", () => {
  it("renders the organization greeting, month and full admin navigation", () => {
    const { container } = renderShell();

    expect(screen.getByText("Welcome, Nukhba Executive Group")).toBeVisible();
    expect(screen.getByText(/Monthly overview/)).toBeVisible();
    expect(
      container.querySelectorAll("[data-workspace-nav-item]"),
    ).toHaveLength(4);
    expect(
      screen.getByRole("link", { name: en.dashboard.shell.overview }),
    ).toHaveAttribute("aria-current", "page");
    const trips = screen.getByRole("link", { name: en.dashboard.shell.trips });
    expect(trips).toHaveAttribute("href", "/dashboard/trips");
    expect(trips).not.toHaveAttribute("aria-disabled");
    expect(
      container.querySelector("[data-workspace-nav-item='expenses'] a"),
    ).toHaveAttribute("href", "/dashboard/expenses");
    const members = container.querySelector(
      "[data-workspace-nav-item='members'] a",
    );
    expect(members).not.toBeNull();
    expect(members).toHaveAttribute("href", "/dashboard/members");
    expect(members).not.toHaveAttribute("aria-disabled");
  });

  it("marks the live Trips route active and shows its neutral topbar subtitle", () => {
    mockState.pathname = "/dashboard/trips";
    const { container } = renderShell();

    const trips = screen.getByRole("link", { name: en.dashboard.shell.trips });
    expect(trips).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: en.dashboard.shell.overview }),
    ).not.toHaveAttribute("aria-current");
    expect(screen.getByText(en.dashboard.shell.tripsSubtitle)).toBeVisible();
    expect(screen.queryByText(/Monthly overview/)).not.toBeInTheDocument();
    expect(
      container.querySelectorAll("[data-workspace-nav-item]"),
    ).toHaveLength(4);
  });

  it("marks the live Members link active with a neutral topbar subtitle", () => {
    mockState.pathname = "/dashboard/members";
    const { container } = renderShell();

    const members = screen.getByRole("link", {
      name: en.dashboard.shell.members,
    });
    expect(members).toHaveAttribute("href", "/dashboard/members");
    expect(members).toHaveAttribute("aria-current", "page");
    expect(members).toHaveAttribute("data-active", "true");
    expect(members.className).toContain("bg-brand-secondary");
    expect(screen.getByText(en.dashboard.shell.membersSubtitle)).toBeVisible();
    expect(screen.queryByText(/Monthly overview/)).not.toBeInTheDocument();
    expect(
      container.querySelector("[data-workspace-nav-item='expenses'] a"),
    ).not.toHaveAttribute("aria-current");
    expect(screen.queryByText("Soon")).not.toBeInTheDocument();
    expect(container.querySelector("[aria-disabled='true']")).toBeNull();
  });

  it("marks the live Expenses link on the list and nested detail with a neutral topbar subtitle", () => {
    mockState.pathname = "/dashboard/expenses";
    const listView = renderShell();

    const listExpenses = listView.getByRole("link", {
      name: en.dashboard.shell.expenses,
    });
    expect(listExpenses).toHaveAttribute("href", "/dashboard/expenses");
    expect(listExpenses).toHaveAttribute("aria-current", "page");
    expect(listExpenses).toHaveAttribute("data-active", "true");
    expect(listExpenses.className).toContain("bg-brand-secondary");
    expect(
      listView.getByText(en.dashboard.shell.expensesSubtitle),
    ).toBeVisible();
    expect(listView.queryByText(/Monthly overview/)).not.toBeInTheDocument();

    const members = listView.container.querySelector(
      "[data-workspace-nav-item='members'] a",
    );
    expect(members).not.toBeNull();
    expect(members).toHaveAttribute("href", "/dashboard/members");
    expect(members).not.toHaveAttribute("aria-disabled");
    expect(members).not.toHaveAttribute("aria-current");
    listView.unmount();

    mockState.pathname = "/dashboard/expenses/STM-2026-12";
    const detailView = renderShell();
    const detailExpenses = detailView.getByRole("link", {
      name: en.dashboard.shell.expenses,
    });

    expect(detailExpenses).toHaveAttribute("href", "/dashboard/expenses");
    expect(detailExpenses).toHaveAttribute("data-active", "true");
    expect(detailExpenses).not.toHaveAttribute("aria-current");
    expect(detailExpenses.className).toContain("bg-brand-secondary");
    expect(
      detailView.getByText(en.dashboard.shell.expensesSubtitle),
    ).toBeVisible();
    expect(detailView.queryByText(/Monthly overview/)).not.toBeInTheDocument();
    expect(
      detailView.getByRole("link", { name: en.dashboard.shell.trips }),
    ).not.toHaveAttribute("aria-current");
  });

  it("narrows navigation to the employee scope when the simulated role changes", () => {
    const { container } = renderShell();

    fireEvent.click(
      screen.getByRole("button", { name: en.dashboard.shell.roleEmployee }),
    );

    expect(
      screen.getByRole("button", { name: en.dashboard.shell.roleEmployee }),
    ).toHaveAttribute("aria-pressed", "true");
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
      container.querySelector("[data-workspace-nav-item='trips'] a"),
    ).toHaveAttribute("href", "/dashboard/trips");
    expect(
      screen.getByRole("link", { name: en.dashboard.shell.trips }),
    ).not.toHaveAttribute("aria-disabled");
  });

  it("awaits signOut, clears corporate context, and navigates to /login on success", async () => {
    renderShell();

    const signOut = screen.getByRole("button", {
      name: en.dashboard.shell.signOut,
    });
    fireEvent.click(signOut);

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

  it("never writes to Web Storage while rendering or switching roles", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    renderShell();

    fireEvent.click(
      screen.getByRole("button", { name: en.dashboard.shell.roleEmployee }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: en.dashboard.shell.roleAdmin }),
    );

    expect(setItem).not.toHaveBeenCalled();
  });
});
