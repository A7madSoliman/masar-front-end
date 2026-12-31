// @vitest-environment jsdom

import type * as NavigationModule from "@/lib/i18n/navigation";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthHint } from "@/lib/auth/auth-hint";
import { HeaderAuthControls } from "./header-auth-controls";

const sessionState = vi.hoisted(() => ({
  value: null as null | {
    status: "loading" | "authenticated" | "unauthenticated" | "error";
    authHint?: AuthHint;
    user: { id: string; email: string; fullName: string } | null;
    hasCorporateAccess?: boolean;
    signOut: () => Promise<boolean>;
    signOutError?: boolean;
    clearSignOutError?: () => void;
  },
}));

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => sessionState.value,
}));

vi.mock("@/lib/i18n/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NavigationModule>();
  return {
    ...actual,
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

const LABELS = {
  loginLabel: "Sign in",
  accountLabel: "My account",
  dashboardLabel: "Dashboard",
  signOutLabel: "Sign out",
};

beforeEach(() => {
  sessionState.value = null;
});

describe("HeaderAuthControls", () => {
  it("renders Sign in directly without a skeleton when loading or errored with no auth hint", () => {
    for (const status of ["loading", "error"] as const) {
      sessionState.value = {
        status,
        authHint: "none",
        user: null,
        signOut: vi.fn().mockResolvedValue(true),
      };
      const { container, unmount } = render(<HeaderAuthControls {...LABELS} />);

      expect(container.querySelector("[data-header-auth-loading]")).toBeNull();
      expect(
        screen.getByRole("link", { name: LABELS.loginLabel }),
      ).toHaveAttribute("href", "/login");
      unmount();
    }
  });

  it("renders 2 matched skeleton pills and never a login link while loading or errored with a personal hint", () => {
    for (const status of ["loading", "error"] as const) {
      sessionState.value = {
        status,
        authHint: "personal",
        user: null,
        signOut: vi.fn().mockResolvedValue(true),
      };
      const { container, unmount } = render(<HeaderAuthControls {...LABELS} />);

      const loading = container.querySelector("[data-header-auth-loading]");
      expect(loading).not.toBeNull();
      expect(
        loading?.querySelectorAll("[data-auth-skeleton-item]"),
      ).toHaveLength(2);
      expect(container.querySelector('a[href="/login"]')).toBeNull();
      expect(
        screen.queryByRole("link", { name: LABELS.loginLabel }),
      ).not.toBeInTheDocument();
      unmount();
    }
  });

  it("renders 3 matched skeleton pills and never a login link while loading or errored with a corporate hint", () => {
    for (const status of ["loading", "error"] as const) {
      sessionState.value = {
        status,
        authHint: "corporate",
        user: null,
        signOut: vi.fn().mockResolvedValue(true),
      };
      const { container, unmount } = render(<HeaderAuthControls {...LABELS} />);

      const loading = container.querySelector("[data-header-auth-loading]");
      expect(loading).not.toBeNull();
      expect(
        loading?.querySelectorAll("[data-auth-skeleton-item]"),
      ).toHaveLength(3);
      expect(container.querySelector('a[href="/login"]')).toBeNull();
      expect(
        screen.queryByRole("link", { name: LABELS.loginLabel }),
      ).not.toBeInTheDocument();
      unmount();
    }
  });

  it("treats a missing session provider as loading rather than signed out", () => {
    sessionState.value = null;
    const { container } = render(<HeaderAuthControls {...LABELS} />);

    expect(
      container.querySelector("[data-header-auth-loading]"),
    ).not.toBeNull();
    expect(container.querySelector('a[href="/login"]')).toBeNull();
  });

  it("renders the sign-in link once the session resolves as unauthenticated", () => {
    sessionState.value = {
      status: "unauthenticated",
      authHint: "none",
      user: null,
      signOut: vi.fn().mockResolvedValue(true),
    };
    const { container } = render(<HeaderAuthControls {...LABELS} />);

    expect(container.querySelector("[data-header-auth-loading]")).toBeNull();
    expect(
      screen.getByRole("link", { name: LABELS.loginLabel }),
    ).toHaveAttribute("href", "/login");
  });

  it("renders account, dashboard and sign-out controls for an authenticated user", () => {
    sessionState.value = {
      status: "authenticated",
      authHint: "corporate",
      user: {
        id: "usr_1",
        email: "user@example.com",
        fullName: "Layla Mansour",
      },
      hasCorporateAccess: true,
      signOut: vi.fn().mockResolvedValue(true),
    };
    const { container } = render(<HeaderAuthControls {...LABELS} />);

    expect(container.querySelector("[data-header-auth-loading]")).toBeNull();
    expect(
      screen.getByRole("link", { name: LABELS.accountLabel }),
    ).toHaveAttribute("href", "/account");
    expect(
      screen.getByRole("link", { name: LABELS.dashboardLabel }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      screen.getByRole("button", { name: LABELS.signOutLabel }),
    ).toBeInTheDocument();
  });
});
