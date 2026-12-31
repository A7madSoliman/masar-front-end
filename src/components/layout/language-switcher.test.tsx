// @vitest-environment jsdom

import type * as NextNavigationModule from "next/navigation";
import { act, render, screen } from "@testing-library/react";
import type * as NextIntlModule from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import type * as NavigationModule from "@/lib/i18n/navigation";

const { mockUseSearchParams, mockUseLocale, mockUsePathname } = vi.hoisted(
  () => ({
    mockUseSearchParams: vi.fn<() => URLSearchParams>(),
    mockUseLocale: vi.fn<() => string>(),
    mockUsePathname: vi.fn<() => string>(),
  }),
);

vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NextNavigationModule>();
  return {
    ...actual,
    useSearchParams: () => mockUseSearchParams(),
  };
});

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof NextIntlModule>();
  return {
    ...actual,
    useLocale: () => mockUseLocale(),
  };
});

vi.mock("@/lib/i18n/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof NavigationModule>();
  return {
    ...actual,
    usePathname: () => mockUsePathname(),
  };
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("LanguageSwitcher", () => {
  it("renders accessible localized links preserving pathname, query, and hash", () => {
    window.history.replaceState(
      null,
      "",
      "/en/booking?tab=vip&tag=a&tag=b#pricing",
    );
    mockUseLocale.mockReturnValue("en");
    mockUsePathname.mockReturnValue("/booking");
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams("tab=vip&tag=a&tag=b"),
    );

    render(<LanguageSwitcher label="Choose language" />);

    const nav = screen.getByRole("navigation", { name: "Choose language" });
    expect(nav).toBeInTheDocument();

    const arabicLink = screen.getByRole("link", { name: "العربية" });
    const englishLink = screen.getByRole("link", { name: "English" });
    const frenchLink = screen.getByRole("link", { name: "Français" });

    expect(arabicLink).toHaveAttribute(
      "href",
      "/ar/booking?tab=vip&tag=a&tag=b#pricing",
    );
    expect(arabicLink).toHaveAttribute("lang", "ar");
    expect(arabicLink).toHaveAttribute("dir", "auto");
    expect(arabicLink).toHaveAttribute("hreflang", "ar");
    expect(arabicLink).not.toHaveAttribute("aria-current");

    expect(englishLink).toHaveAttribute(
      "href",
      "/en/booking?tab=vip&tag=a&tag=b#pricing",
    );
    expect(englishLink).toHaveAttribute("aria-current", "page");

    expect(frenchLink).toHaveAttribute(
      "href",
      "/fr/booking?tab=vip&tag=a&tag=b#pricing",
    );
    expect(frenchLink).toHaveAttribute("lang", "fr");
    expect(frenchLink).toHaveAttribute("hreflang", "fr");
    expect(frenchLink).not.toHaveAttribute("aria-current");
  });

  it("updates link hrefs when the URL hash changes", () => {
    window.history.replaceState(null, "", "/ar?view=compact#overview");
    mockUseLocale.mockReturnValue("ar");
    mockUsePathname.mockReturnValue("/");
    mockUseSearchParams.mockReturnValue(new URLSearchParams("view=compact"));

    render(<LanguageSwitcher label="اختر اللغة" />);

    expect(screen.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/en?view=compact#overview",
    );

    act(() => {
      window.history.replaceState(null, "", "/ar?view=compact#faq");
      window.dispatchEvent(new Event("hashchange"));
    });

    expect(screen.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/en?view=compact#faq",
    );
  });

  it("renders the compact dropdown switcher on non-homepage routes when compact is enabled", () => {
    window.history.replaceState(null, "", "/ar/about?ref=nav#story");
    mockUseLocale.mockReturnValue("ar");
    mockUsePathname.mockReturnValue("/about");
    mockUseSearchParams.mockReturnValue(new URLSearchParams("ref=nav"));

    const { container } = render(
      <LanguageSwitcher compact label="اختر اللغة" />,
    );

    const details = container.querySelector("details");
    expect(details).toBeInTheDocument();
    const summary = details?.querySelector("summary");
    expect(summary).toHaveAttribute("aria-label", "اختر اللغة: العربية");
    expect(summary).toHaveTextContent("العربية");
    expect(screen.getByRole("link", { name: "العربية" })).toHaveAttribute(
      "href",
      "/ar/about?ref=nav#story",
    );
    expect(screen.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/en/about?ref=nav#story",
    );
    expect(screen.getByRole("link", { name: "Français" })).toHaveAttribute(
      "href",
      "/fr/about?ref=nav#story",
    );
  });
});
