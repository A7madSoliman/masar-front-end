// @vitest-environment jsdom

import type * as BookingModule from "@/features/booking";
import type * as NextNavigationModule from "next/navigation";
import type * as NavigationModule from "@/lib/i18n/navigation";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { AccountShell } from "./account-shell";

const { mockClearBookingHandoff, mockPush, mockState } = vi.hoisted(() => ({
  mockClearBookingHandoff: vi.fn(),
  mockPush: vi.fn(),
  mockState: { pathname: "/account" },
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
    useRouter: () => ({ push: mockPush }),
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
  mockState.pathname = "/account";
  mockClearBookingHandoff.mockClear();
  mockPush.mockClear();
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
      <AccountShell
        brand="MASAR"
        labels={en.account.shell}
        languageLabel={en.languageSwitcher.label}
      >
        <h1>Account content</h1>
      </AccountShell>
    </NextIntlClientProvider>,
  );
}

describe("AccountShell", () => {
  it("renders the personal shell with three account nav items and zero corporate role controls", () => {
    const { container } = renderShell();

    expect(
      screen.getByRole("heading", { level: 1, name: "Account content" }),
    ).toBeVisible();
    expect(container.querySelector("[data-account-shell]")).not.toBeNull();
    expect(container.querySelector("main#main-content")).not.toBeNull();
    expect(
      screen.getByRole("navigation", { name: en.account.shell.navLabel }),
    ).toBeVisible();
    expect(container.querySelectorAll("[data-account-nav-item]")).toHaveLength(
      3,
    );

    const overview = screen.getByRole("link", {
      name: en.account.shell.overview,
    });
    expect(overview).toHaveAttribute("href", "/account");
    expect(overview).toHaveAttribute("aria-current", "page");
    expect(overview).toHaveAttribute("data-active", "true");

    const bookings = screen.getByRole("link", {
      name: en.account.shell.bookings,
    });
    expect(bookings).toHaveAttribute("href", "/account/bookings");
    expect(bookings).not.toHaveAttribute("aria-current");

    const profile = container.querySelector(
      "[data-account-nav-item='profile'] [aria-disabled='true']",
    );
    expect(profile).not.toBeNull();
    expect(profile).toHaveTextContent(en.account.shell.profile);
    expect(profile).toHaveTextContent(en.account.shell.soon);
    expect(profile?.querySelector("a")).toBeNull();
    expect(container.querySelector("a[href*='/account/profile']")).toBeNull();

    expect(screen.getByText("Welcome, Tarek El-Masry")).toBeVisible();
    expect(screen.getByText(en.account.shell.overviewSubtitle)).toBeVisible();

    expect(container.querySelector("[data-role-option]")).toBeNull();
    expect(container.querySelector("[data-workspace-nav-item]")).toBeNull();
    expect(container).not.toHaveTextContent(
      /Nukhba|Corporate admin|Corporate employee|Simulation role/,
    );
  });

  it("marks My bookings active with its neutral subtitle", () => {
    mockState.pathname = "/account/bookings";
    const { container } = renderShell();

    const bookings = screen.getByRole("link", {
      name: en.account.shell.bookings,
    });
    expect(bookings).toHaveAttribute("aria-current", "page");
    expect(bookings).toHaveAttribute("data-active", "true");
    expect(
      screen.getByRole("link", { name: en.account.shell.overview }),
    ).not.toHaveAttribute("aria-current");
    expect(screen.getByText(en.account.shell.bookingsSubtitle)).toBeVisible();
    expect(
      screen.queryByText(en.account.shell.overviewSubtitle),
    ).not.toBeInTheDocument();
    expect(container.querySelectorAll("[data-account-nav-item]")).toHaveLength(
      3,
    );
  });

  it("clears any booking handoff before booking a new trip and signing out", () => {
    const { container } = renderShell();

    const bookTrip = screen.getByRole("link", {
      name: en.account.shell.bookNewTrip,
    });
    expect(bookTrip).toHaveAttribute("href", "/booking");
    fireEvent.click(bookTrip);
    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);

    fireEvent.click(
      container.querySelector("[data-account-sign-out]") as HTMLElement,
    );
    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("never writes to Web Storage while rendering and navigating the shell", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    renderShell();

    fireEvent.click(
      screen.getByRole("link", { name: en.account.shell.bookings }),
    );
    fireEvent.click(
      screen.getByRole("link", { name: en.account.shell.overview }),
    );

    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
