// @vitest-environment jsdom

import type * as NextNavigationModule from "next/navigation";
import type { ReactNode } from "react";
import type * as BookingModule from "@/features/booking";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { WorkspaceShell } from "./workspace-shell";

const { mockClearBookingHandoff } = vi.hoisted(() => ({
  mockClearBookingHandoff: vi.fn(),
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
    usePathname: () => "/dashboard",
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
      container.querySelector("[data-workspace-nav-item='trips']"),
    ).not.toBeNull();
  });

  it("signs out to the localized login route and clears corporate context", () => {
    renderShell();

    const signOut = screen.getByRole("link", {
      name: en.dashboard.shell.signOut,
    });
    expect(signOut).toHaveAttribute("href", "/login");
    fireEvent.click(signOut);

    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);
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
