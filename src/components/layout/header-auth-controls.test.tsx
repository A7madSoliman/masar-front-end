// @vitest-environment jsdom

import type * as NavigationModule from "@/lib/i18n/navigation";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HeaderAuthControls } from "./header-auth-controls";

const sessionState = vi.hoisted(() => ({
  value: null as null | {
    status: "loading" | "authenticated" | "unauthenticated" | "error";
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
  it("renders a neutral skeleton and never a sign-in link while the session is loading", () => {
    sessionState.value = {
      status: "loading",
      user: null,
      signOut: vi.fn().mockResolvedValue(true),
    };
    const { container } = render(<HeaderAuthControls {...LABELS} />);

    expect(
      container.querySelector("[data-header-auth-loading]"),
    ).not.toBeNull();
    expect(container.querySelector('a[href="/login"]')).toBeNull();
    expect(
      screen.queryByRole("link", { name: LABELS.loginLabel }),
    ).not.toBeInTheDocument();
  });

  it("keeps the neutral skeleton and never shows Sign in after a transient session error", () => {
    sessionState.value = {
      status: "error",
      user: null,
      signOut: vi.fn().mockResolvedValue(true),
    };
    const { container } = render(<HeaderAuthControls {...LABELS} />);

    expect(
      container.querySelector("[data-header-auth-loading]"),
    ).not.toBeNull();
    expect(container.querySelector('a[href="/login"]')).toBeNull();
    expect(
      screen.queryByRole("link", { name: LABELS.loginLabel }),
    ).not.toBeInTheDocument();
  });

  it("treats a missing session provider as loading rather than signed out", () => {
    sessionState.value = null;
    const { container } = render(<HeaderAuthControls {...LABELS} />);

    expect(
      container.querySelector("[data-header-auth-loading]"),
    ).not.toBeNull();
    expect(container.querySelector('a[href="/login"]')).toBeNull();
  });

  it("renders the sign-in link only once the session resolves as unauthenticated", () => {
    sessionState.value = {
      status: "unauthenticated",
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
