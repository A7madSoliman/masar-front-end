import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isSafePackageImageUrl,
  isValidPublicPackagesResponse,
  listPublicPackages,
  resolveLocalizedPackageName,
  resolvePackageImageUrl,
  type PublicPackagesResponse,
} from "./packages";
import { fetchPublicPackagesServer } from "./packages.server";

const SAMPLE_CATALOG: PublicPackagesResponse = {
  currency: "USD",
  minStartingFareCents: 8500,
  packages: [
    {
      id: "pkg-1",
      slug: "ramses",
      nameEn: "Cairo Airport - Ramses Hotel",
      nameAr: "مطار القاهرة - فندق رمسيس",
      nameFr: "Aéroport du Caire - Hôtel Ramsès",
      baseFareCents: 8500,
      startingFareCents: 8500,
      currency: "USD",
      imageUrl: "/images/marketing/packages/ramses.webp",
      sortOrder: 6,
      updatedAt: "2026-12-30T16:00:00.000Z",
    },
  ],
  classSupplements: [
    {
      vehicleClassSlug: "executive-sedan",
      supplementCents: 0,
      onDemandPremiumCents: 1500,
    },
  ],
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("packages API helpers", () => {
  it("validates safe local and https package image URLs and rejects unsafe schemes", () => {
    expect(
      isSafePackageImageUrl("/images/marketing/packages/ramses.webp"),
    ).toBe(true);
    expect(
      isSafePackageImageUrl("https://cdn.masar.example/packages/ramses.webp"),
    ).toBe(true);
    expect(isSafePackageImageUrl("http://insecure.example/a.webp")).toBe(false);
    expect(isSafePackageImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafePackageImageUrl("data:image/svg+xml;base64,abc")).toBe(false);
    expect(isSafePackageImageUrl("//evil.example/a.webp")).toBe(false);
    expect(isSafePackageImageUrl("/images/../secret.webp")).toBe(false);
    expect(
      isSafePackageImageUrl("https://user:pass@cdn.example/image.webp"),
    ).toBe(false);
  });

  it("falls back to canonical local image when DB imageUrl is null or invalid", () => {
    expect(resolvePackageImageUrl({ slug: "ramses", imageUrl: null })).toEqual({
      src: "/images/marketing/packages/ramses.webp",
      isExternal: false,
    });
    expect(
      resolvePackageImageUrl({
        slug: "ramses",
        imageUrl: "javascript:alert(1)",
      }),
    ).toEqual({
      src: "/images/marketing/packages/ramses.webp",
      isExternal: false,
    });
    expect(
      resolvePackageImageUrl({
        slug: "custom-route",
        imageUrl: "https://cdn.masar.example/custom.webp",
      }),
    ).toEqual({
      src: "https://cdn.masar.example/custom.webp",
      isExternal: true,
    });
    expect(
      resolvePackageImageUrl({
        slug: "custom-route",
        imageUrl: "HTTPS://CDN.MASAR.EXAMPLE/custom.webp",
      }),
    ).toEqual({
      src: "https://cdn.masar.example/custom.webp",
      isExternal: true,
    });
    expect(
      resolvePackageImageUrl({ slug: "custom-route", imageUrl: null }),
    ).toBeNull();
  });

  it("resolves localized DB package names with fallback", () => {
    const pkg = SAMPLE_CATALOG.packages[0]!;
    expect(resolveLocalizedPackageName(pkg, "ar")).toBe(pkg.nameAr);
    expect(resolveLocalizedPackageName(pkg, "fr")).toBe(pkg.nameFr);
    expect(resolveLocalizedPackageName(pkg, "en")).toBe(pkg.nameEn);
    expect(
      resolveLocalizedPackageName({ ...pkg, nameAr: "   " }, "ar", {
        ramses: "Fallback Label",
      }),
    ).toBe("Fallback Label");
    expect(
      resolveLocalizedPackageName(
        {
          slug: "custom-empty-name",
          nameEn: "   ",
          nameAr: "   ",
          nameFr: "   ",
        },
        "ar",
      ),
    ).toBe("custom-empty-name");
  });

  it("validates PublicPackagesResponse payloads strictly", () => {
    expect(isValidPublicPackagesResponse(SAMPLE_CATALOG)).toBe(true);
    expect(
      isValidPublicPackagesResponse({
        currency: "USD",
        minStartingFareCents: null,
        packages: [],
        classSupplements: [],
      }),
    ).toBe(true);
    expect(isValidPublicPackagesResponse(null)).toBe(false);
    expect(
      isValidPublicPackagesResponse({
        ...SAMPLE_CATALOG,
        packages: [{ ...SAMPLE_CATALOG.packages[0]!, startingFareCents: 0 }],
      }),
    ).toBe(false);
  });

  it("fetches packages via client helper", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ status: "success", data: SAMPLE_CATALOG }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await listPublicPackages();
    expect(result).toEqual(SAMPLE_CATALOG);
  });

  it("returns catalog from server loader without setting cache: no-store", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BACKEND_INTERNAL_URL", "https://masar-back-end.vercel.app");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ status: "success", data: SAMPLE_CATALOG }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await fetchPublicPackagesServer();
    expect(result).toEqual(SAMPLE_CATALOG);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://masar-back-end.vercel.app/api/v1/packages");
    expect(init?.cache).not.toBe("no-store");
  });

  it("returns null gracefully when BACKEND_INTERNAL_URL is unset in production or request fails", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BACKEND_INTERNAL_URL", "");
    expect(await fetchPublicPackagesServer()).toBeNull();

    vi.stubEnv("BACKEND_INTERNAL_URL", "https://masar-back-end.vercel.app");
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("boom"));
    expect(await fetchPublicPackagesServer()).toBeNull();
  });
});
