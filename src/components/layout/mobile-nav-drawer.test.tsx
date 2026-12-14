// @vitest-environment jsdom

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import type * as NavigationModule from "@/lib/i18n/navigation";
import { describe, expect, it, vi } from "vitest";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import type { NavLinkItem } from "@/components/layout/nav-config";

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

describe("MobileNavDrawer", () => {
  it("toggles aria-expanded, renders nav items, and closes on Escape while restoring focus", () => {
    render(
      <MobileNavDrawer
        items={NAV_ITEMS}
        languageLabel="Choose language"
        navLabel="Mobile navigation"
        openMenuLabel="Open navigation menu"
        closeMenuLabel="Close navigation menu"
        loginLabel="Sign in"
        bookNowLabel="Book now"
      />,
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
