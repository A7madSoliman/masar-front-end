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
import { useAccountProfile } from "./account-profile-context";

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

function ProfileNameUpdater() {
  const { updateProfile } = useAccountProfile();
  return (
    <button
      type="button"
      onClick={() =>
        updateProfile({ fullName: "Nour Hassan", phone: "+20 100 123 4567" })
      }
    >
      Update profile
    </button>
  );
}

describe("AccountShell", () => {
  it("renders the personal shell with three live account nav items and zero corporate role controls", () => {
    mockState.pathname = "/account";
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

    const profile = screen.getByRole("link", {
      name: en.account.shell.profile,
    });
    expect(profile).toHaveAttribute("href", "/account/profile");
    expect(profile).not.toHaveAttribute("aria-current");
    expect(profile).not.toHaveAttribute("aria-disabled");
    expect(
      container.querySelector(
        "[data-account-nav-item='profile'] [aria-disabled='true']",
      ),
    ).toBeNull();
    expect(screen.queryByText(/Soon/i)).toBeNull();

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

  it("marks Profile & security active with its own neutral subtitle", () => {
    mockState.pathname = "/account/profile";
    const { container } = renderShell();

    const profile = screen.getByRole("link", {
      name: en.account.shell.profile,
    });
    expect(profile).toHaveAttribute("href", "/account/profile");
    expect(profile).toHaveAttribute("aria-current", "page");
    expect(profile).toHaveAttribute("data-active", "true");
    expect(
      screen.getByRole("link", { name: en.account.shell.overview }),
    ).not.toHaveAttribute("aria-current");
    expect(screen.getByText(en.account.shell.profileSubtitle)).toBeVisible();
    expect(
      screen.queryByText(en.account.shell.overviewSubtitle),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(en.account.shell.bookingsSubtitle),
    ).not.toBeInTheDocument();
    expect(container.querySelectorAll("[data-account-nav-item]")).toHaveLength(
      3,
    );
  });

  it("updates the topbar greeting from the in-memory profile context", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <AccountShell
          brand="MASAR"
          labels={en.account.shell}
          languageLabel={en.languageSwitcher.label}
        >
          <ProfileNameUpdater />
        </AccountShell>
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Welcome, Tarek El-Masry")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Update profile" }));
    expect(screen.getByText("Welcome, Nour Hassan")).toBeVisible();
    expect(screen.queryByText("Welcome, Tarek El-Masry")).toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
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
