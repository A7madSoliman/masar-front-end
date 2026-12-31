// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import type { PublicPackagesResponse } from "@/lib/api/packages";

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "en"),
  getTranslations: vi.fn(async () => (key: string) => {
    if (key === "packagesTitle") return en.home.packagesTitle;
    if (key === "packagesSubtitle") return en.home.packagesSubtitle;
    if (key.startsWith("packages.")) {
      const sub = key.slice(
        "packages.".length,
      ) as keyof typeof en.home.packages;
      return en.home.packages[sub];
    }
    return key;
  }),
}));

vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({
    href,
    className,
    children,
  }: {
    href: string;
    className?: string;
    children: React.ReactNode;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import { HomePackages } from "./home-packages";

const LIVE_CATALOG: PublicPackagesResponse = {
  currency: "USD",
  minStartingFareCents: 8500,
  packages: [
    {
      id: "1",
      slug: "pyramids",
      nameEn: "Cairo Airport - Giza Pyramids",
      nameAr: "مطار القاهرة - أهرامات الجيزة",
      nameFr: "Aéroport du Caire - Pyramides de Gizeh",
      baseFareCents: 12000,
      startingFareCents: 12000,
      currency: "USD",
      imageUrl: "/images/marketing/packages/pyramids.webp",
      sortOrder: 1,
      updatedAt: "2026-12-30T16:00:00.000Z",
    },
    {
      id: "2",
      slug: "ramses",
      nameEn: "Ramses DB Custom Title",
      nameAr: "رمسيس",
      nameFr: "Ramsès",
      baseFareCents: 8500,
      startingFareCents: 8500,
      currency: "USD",
      imageUrl: "/images/marketing/packages/ramses.webp",
      sortOrder: 6,
      updatedAt: "2026-12-30T16:00:00.000Z",
    },
    {
      id: "3",
      slug: "new-alamein",
      nameEn: "Cairo Airport - New Alamein",
      nameAr: "مطار القاهرة - العلمين الجديدة",
      nameFr: "Aéroport du Caire - New Alamein",
      baseFareCents: 29500,
      startingFareCents: 29500,
      currency: "USD",
      imageUrl: "https://cdn.masar.example/alamein.webp",
      sortOrder: 7,
      updatedAt: "2026-12-30T16:00:00.000Z",
    },
  ],
  classSupplements: [],
};

describe("HomePackages", () => {
  it("renders active DB packages with live formatted fares, DB names, and extra package row", async () => {
    const view = await HomePackages({ catalogOverride: LIVE_CATALOG });
    const { container } = render(view);

    expect(container.querySelector("section#packages")).not.toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByText("$120")).toBeInTheDocument();
    expect(screen.getByText("Ramses DB Custom Title")).toBeInTheDocument();
    expect(screen.getByText("$85")).toBeInTheDocument();
    expect(screen.getByText("Cairo Airport - New Alamein")).toBeInTheDocument();
    expect(screen.getByText("$295")).toBeInTheDocument();
  });

  it("renders canonical fallback cards with no numeric price when API returns null", async () => {
    const view = await HomePackages({ catalogOverride: null });
    render(view);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(6);
    expect(screen.getAllByText(en.home.packages.fareAtBooking)).toHaveLength(6);
    expect(screen.queryByText(/\$120/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$85/)).not.toBeInTheDocument();
  });

  it("hides the packages section when API succeeds with zero active packages", async () => {
    const view = await HomePackages({
      catalogOverride: {
        currency: "USD",
        minStartingFareCents: null,
        packages: [],
        classSupplements: [],
      },
    });
    expect(view).toBeNull();
  });

  it("omits the canonical bento grid when only extra custom DB packages are active", async () => {
    const view = await HomePackages({
      catalogOverride: {
        currency: "USD",
        minStartingFareCents: 29500,
        packages: [
          {
            id: "extra-1",
            slug: "new-alamein",
            nameEn: "Cairo Airport - New Alamein",
            nameAr: "مطار القاهرة - العلمين الجديدة",
            nameFr: "Aéroport du Caire - New Alamein",
            baseFareCents: 29500,
            startingFareCents: 29500,
            currency: "USD",
            imageUrl: "HTTPS://cdn.masar.example/alamein.webp",
            sortOrder: 1,
            updatedAt: "2026-12-30T16:00:00.000Z",
          },
        ],
        classSupplements: [],
      },
    });
    const { container } = render(view);

    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("Cairo Airport - New Alamein")).toBeInTheDocument();
    expect(screen.getByText("$295")).toBeInTheDocument();
    expect(container.querySelector('[class^="_grid_"]')).toBeNull();
    expect(container.querySelector('[class*="extraGrid"]')).not.toBeNull();
  });

  it("collapses bento tracks cleanly when canonical packages are partially deactivated", async () => {
    const view = await HomePackages({
      catalogOverride: {
        currency: "USD",
        minStartingFareCents: 11000,
        packages: [
          {
            id: "s-1",
            slug: "settlement",
            nameEn: "Cairo Airport - Fifth Settlement",
            nameAr: "مطار القاهرة - التجمع الخامس",
            nameFr: "Aéroport du Caire - Cinquième District",
            baseFareCents: 11000,
            startingFareCents: 11000,
            currency: "USD",
            imageUrl: "/images/marketing/packages/settlement.webp",
            sortOrder: 1,
            updatedAt: "2026-12-30T16:00:00.000Z",
          },
        ],
        classSupplements: [],
      },
    });
    const { container } = render(view);

    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(container.querySelector('[class*="gridSingle"]')).not.toBeNull();
    expect(
      container.querySelector('[class*="featuredCompact"]'),
    ).not.toBeNull();
    expect(container.querySelector('[class*="featuredSingle"]')).not.toBeNull();
    expect(container.querySelector('[class*="remaining"]')).toBeNull();
  });
});
