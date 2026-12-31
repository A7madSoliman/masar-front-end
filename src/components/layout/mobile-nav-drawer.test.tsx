// @vitest-environment jsdom

import type * as NextNavigationModule from "next/navigation";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import type { NavLinkItem } from "@/components/layout/nav-config";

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
    usePathname: () => "/services",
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

const NAV_ITEMS: NavLinkItem[] = [
  { key: "home", href: "/", label: "Home" },
  { key: "services", href: "/services", label: "Services" },
  { key: "contact", href: "/contact", label: "Contact" },
];

const DRAWER_LABELS = {
  items: NAV_ITEMS,
  languageLabel: "Choose language",
  navLabel: "Mobile navigation",
  openMenuLabel: "Open navigation menu",
  closeMenuLabel: "Close navigation menu",
  loginLabel: "Sign in",
  accountLabel: "My account",
  dashboardLabel: "Dashboard",
  signOutLabel: "Sign out",
  bookNowLabel: "Book now",
};

beforeEach(() => {
  sessionState.value = null;
});

describe("MobileNavDrawer", () => {
  it("shows a neutral auth skeleton instead of a sign-in link while the session is loading", () => {
    sessionState.value = {
      status: "loading",
      user: null,
      signOut: vi.fn().mockResolvedValue(true),
    };
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <MobileNavDrawer {...DRAWER_LABELS} />
      </NextIntlClientProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    expect(document.querySelector("[data-header-auth-loading]")).not.toBeNull();
    expect(document.querySelector('a[href="/login"]')).toBeNull();
    expect(screen.getByRole("link", { name: "Book now" })).toBeInTheDocument();
  });

  it("keeps the neutral auth skeleton instead of showing Sign in after a transient session error", () => {
    sessionState.value = {
      status: "error",
      user: null,
      signOut: vi.fn().mockResolvedValue(true),
    };
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <MobileNavDrawer {...DRAWER_LABELS} />
      </NextIntlClientProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    expect(document.querySelector("[data-header-auth-loading]")).not.toBeNull();
    expect(document.querySelector('a[href="/login"]')).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Sign in" }),
    ).not.toBeInTheDocument();
  });

  it("renders account, dashboard and sign-out controls for an authenticated user", () => {
    sessionState.value = {
      status: "authenticated",
      user: {
        id: "usr_1",
        email: "layla@nukhba.example",
        fullName: "Layla Mansour",
      },
      hasCorporateAccess: true,
      signOut: vi.fn().mockResolvedValue(true),
    };
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <MobileNavDrawer {...DRAWER_LABELS} />
      </NextIntlClientProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    expect(document.querySelector("[data-header-auth-loading]")).toBeNull();
    expect(screen.getByRole("link", { name: "My account" })).toHaveAttribute(
      "href",
      "/account",
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(
      screen.getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
  });

  it("toggles aria-expanded, renders nav items, and closes on Escape while restoring focus", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <MobileNavDrawer
          items={NAV_ITEMS}
          languageLabel="Choose language"
          navLabel="Mobile navigation"
          openMenuLabel="Open navigation menu"
          closeMenuLabel="Close navigation menu"
          loginLabel="Sign in"
          accountLabel="My account"
          dashboardLabel="Dashboard"
          signOutLabel="Sign out"
          bookNowLabel="Book now"
        />
      </NextIntlClientProvider>,
    );

    const openTrigger = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    expect(openTrigger).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();

    fireEvent.click(openTrigger);

    const closeTrigger = screen.getByRole("button", {
      name: "Close navigation menu",
    });
    expect(closeTrigger).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("navigation", { name: "Choose language" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Services" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Book now" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(
      screen.getByRole("button", { name: "Open navigation menu" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(openTrigger);
  });
});
