import type { AppLocale } from "@/lib/i18n/routing";
import { apiRequest } from "./client";

export interface PublicMobilityPackageDto {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  nameFr: string;
  baseFareCents: number;
  startingFareCents: number;
  currency: string;
  imageUrl: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface PackageClassSupplementDto {
  vehicleClassSlug: string;
  supplementCents: number;
  onDemandPremiumCents: number;
}

export interface PublicPackagesResponse {
  currency: string;
  minStartingFareCents: number | null;
  packages: PublicMobilityPackageDto[];
  classSupplements: PackageClassSupplementDto[];
}

export const CANONICAL_PACKAGE_SLUGS = [
  "pyramids",
  "coast",
  "settlement",
  "alexandria",
  "october",
  "ramses",
] as const;

export type CanonicalPackageSlug = (typeof CANONICAL_PACKAGE_SLUGS)[number];

const CANONICAL_SLUG_SET = new Set<string>(CANONICAL_PACKAGE_SLUGS);

export function isCanonicalPackageSlug(
  slug: string,
): slug is CanonicalPackageSlug {
  return CANONICAL_SLUG_SET.has(slug);
}

/**
 * Validates that a package card image URL is either a safe local `/images/...`
 * asset path or a clean `https://` URL without credentials.
 */
export function isSafePackageImageUrl(raw: string | null | undefined): boolean {
  if (typeof raw !== "string") {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001f\u007f\s]/.test(trimmed)) {
    return false;
  }
  if (trimmed.startsWith("/images/") && !trimmed.startsWith("//")) {
    return !trimmed.includes("..");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function resolvePackageImageUrl(
  pkg: Pick<PublicMobilityPackageDto, "slug" | "imageUrl">,
): { src: string; isExternal: boolean } | null {
  const candidate = pkg.imageUrl?.trim();
  if (candidate && isSafePackageImageUrl(candidate)) {
    const isExternal = /^https:\/\//i.test(candidate);
    return {
      src: isExternal ? new URL(candidate).toString() : candidate,
      isExternal,
    };
  }
  if (isCanonicalPackageSlug(pkg.slug)) {
    return {
      src: `/images/marketing/packages/${pkg.slug}.webp`,
      isExternal: false,
    };
  }
  return null;
}

export function resolveLocalizedPackageName(
  pkg: Pick<PublicMobilityPackageDto, "slug" | "nameEn" | "nameAr" | "nameFr">,
  locale: AppLocale,
  fallbackLabels?: Partial<Record<string, string>>,
): string {
  const localized =
    locale === "ar" ? pkg.nameAr : locale === "fr" ? pkg.nameFr : pkg.nameEn;
  const trimmed = localized.trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  return fallbackLabels?.[pkg.slug] || pkg.nameEn.trim() || pkg.slug;
}

const PACKAGE_ROUTE_SEPARATOR = /\s+[-–—]\s+/;

/**
 * Splits a localized package route title (e.g. `"Cairo Airport - Giza Pyramids"`)
 * on the first whitespace-surrounded dash into separate `pickup` and `destination`
 * fields. Preserves in-word hyphens and falls back to `{ pickup: "", destination }`
 * for single-segment custom package titles.
 */
export function splitPackageRoute(label: string): {
  pickup: string;
  destination: string;
} {
  const trimmed = label.trim();
  if (!trimmed) {
    return { pickup: "", destination: "" };
  }
  const match = PACKAGE_ROUTE_SEPARATOR.exec(trimmed);
  if (match) {
    const pickup = trimmed.slice(0, match.index).trim();
    const destination = trimmed.slice(match.index + match[0].length).trim();
    if (pickup && destination) {
      return { pickup, destination };
    }
  }
  return { pickup: "", destination: trimmed };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidCurrency(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value.trim());
}

function isValidPackageDto(value: unknown): value is PublicMobilityPackageDto {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.slug === "string" &&
    value.slug.trim().length > 0 &&
    typeof value.nameEn === "string" &&
    typeof value.nameAr === "string" &&
    typeof value.nameFr === "string" &&
    typeof value.baseFareCents === "number" &&
    Number.isInteger(value.baseFareCents) &&
    value.baseFareCents > 0 &&
    typeof value.startingFareCents === "number" &&
    Number.isInteger(value.startingFareCents) &&
    value.startingFareCents > 0 &&
    isValidCurrency(value.currency) &&
    (value.imageUrl === null || typeof value.imageUrl === "string") &&
    typeof value.sortOrder === "number" &&
    Number.isInteger(value.sortOrder) &&
    value.sortOrder >= 0 &&
    typeof value.updatedAt === "string"
  );
}

function isValidClassSupplementDto(
  value: unknown,
): value is PackageClassSupplementDto {
  if (!isRecord(value)) return false;
  return (
    typeof value.vehicleClassSlug === "string" &&
    typeof value.supplementCents === "number" &&
    Number.isInteger(value.supplementCents) &&
    value.supplementCents >= 0 &&
    typeof value.onDemandPremiumCents === "number" &&
    Number.isInteger(value.onDemandPremiumCents) &&
    value.onDemandPremiumCents >= 0
  );
}

export function isValidPublicPackagesResponse(
  value: unknown,
): value is PublicPackagesResponse {
  if (!isRecord(value)) return false;
  if (!isValidCurrency(value.currency)) return false;
  if (
    value.minStartingFareCents !== null &&
    (typeof value.minStartingFareCents !== "number" ||
      !Number.isInteger(value.minStartingFareCents) ||
      value.minStartingFareCents <= 0)
  ) {
    return false;
  }
  if (
    !Array.isArray(value.packages) ||
    !value.packages.every(isValidPackageDto)
  ) {
    return false;
  }
  if (
    !Array.isArray(value.classSupplements) ||
    !value.classSupplements.every(isValidClassSupplementDto)
  ) {
    return false;
  }
  return true;
}

export function listPublicPackages(
  signal?: AbortSignal,
): Promise<PublicPackagesResponse> {
  return apiRequest<PublicPackagesResponse>("/api/v1/packages", {
    method: "GET",
    signal,
  });
}
