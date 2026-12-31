import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { formatUsdFromCents } from "@/features/booking/model/format";
import {
  CANONICAL_PACKAGE_SLUGS,
  isCanonicalPackageSlug,
  resolveLocalizedPackageName,
  resolvePackageImageUrl,
  type CanonicalPackageSlug,
  type PublicMobilityPackageDto,
  type PublicPackagesResponse,
} from "@/lib/api/packages";
import { fetchPublicPackagesServer } from "@/lib/api/packages.server";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import packagesStyles from "./home-packages.module.css";
import { PackageBookingLink } from "./package-booking-link";

interface RenderCardItem {
  slug: string;
  label: string;
  priceText: string;
  image: { src: string; isExternal: boolean } | null;
  bentoClass?: CanonicalPackageSlug;
  isLargeSizes: boolean;
}

const FEATURED_SLUGS = new Set<CanonicalPackageSlug>([
  "pyramids",
  "coast",
  "settlement",
]);
const STACK_SLUGS = new Set<CanonicalPackageSlug>(["october", "ramses"]);

export async function HomePackages({
  catalogOverride,
}: {
  /** Optional override for unit tests; undefined fetches live via ISR. */
  catalogOverride?: PublicPackagesResponse | null;
} = {}) {
  const [t, localeRaw, catalog] = await Promise.all([
    getTranslations("home"),
    getLocale(),
    catalogOverride !== undefined
      ? Promise.resolve(catalogOverride)
      : fetchPublicPackagesServer(),
  ]);
  const locale = localeRaw as AppLocale;

  // API succeeded with zero active packages: hide section completely so
  // deactivated packages are never resurrected with stale prices.
  if (catalog !== null && catalog.packages.length === 0) {
    return null;
  }

  const fallbackLabels: Record<CanonicalPackageSlug, string> = {
    pyramids: t("packages.pyramids"),
    coast: t("packages.coast"),
    settlement: t("packages.settlement"),
    alexandria: t("packages.alexandria"),
    october: t("packages.october"),
    ramses: t("packages.ramses"),
  };

  let items: RenderCardItem[];
  if (catalog === null) {
    // Graceful outage fallback: keep canonical routes navigable without any numeric price.
    items = CANONICAL_PACKAGE_SLUGS.map((slug) => ({
      slug,
      label: fallbackLabels[slug],
      priceText: t("packages.fareAtBooking"),
      image: {
        src: `/images/marketing/packages/${slug}.webp`,
        isExternal: false,
      },
      bentoClass: slug,
      isLargeSizes: slug === "pyramids",
    }));
  } else {
    items = catalog.packages.map((pkg: PublicMobilityPackageDto) => {
      const canonical = isCanonicalPackageSlug(pkg.slug) ? pkg.slug : undefined;
      return {
        slug: pkg.slug,
        label: resolveLocalizedPackageName(pkg, locale, fallbackLabels),
        priceText: formatUsdFromCents(
          pkg.startingFareCents,
          locale,
          pkg.currency,
        ),
        image: resolvePackageImageUrl(pkg),
        bentoClass: canonical,
        isLargeSizes: pkg.slug === "pyramids",
      };
    });
  }

  const featured = items.filter(
    (item) => item.bentoClass && FEATURED_SLUGS.has(item.bentoClass),
  );
  const alexandria = items.find((item) => item.bentoClass === "alexandria");
  const stack = items.filter(
    (item) => item.bentoClass && STACK_SLUGS.has(item.bentoClass),
  );
  const extra = items.filter((item) => !item.bentoClass);

  const hasFeatured = featured.length > 0;
  const hasRemaining = Boolean(alexandria) || stack.length > 0;
  const hasGrid = hasFeatured || hasRemaining;
  const hasPyramids = featured.some((item) => item.bentoClass === "pyramids");
  const isFeaturedSingle = featured.length === 1;
  const isFeaturedCompact =
    hasFeatured && (!hasPyramids || featured.length < 3);
  const isRemainingSingle = !alexandria || stack.length === 0;

  function renderCard(item: RenderCardItem) {
    return (
      <PackageBookingLink
        key={item.slug}
        packageId={item.slug}
        className={cn(
          packagesStyles.card,
          item.bentoClass
            ? packagesStyles[item.bentoClass]
            : packagesStyles.extraCard,
        )}
      >
        {item.image ? (
          <Image
            src={item.image.src}
            alt=""
            fill
            loading="lazy"
            unoptimized={item.image.isExternal}
            sizes={
              item.isLargeSizes
                ? "(max-width: 640px) 100vw, 620px"
                : "(max-width: 640px) 65vw, 610px"
            }
          />
        ) : null}
        <div className={packagesStyles.caption}>
          <h3>{item.label}</h3>
          <bdi className={packagesStyles.price}>{item.priceText}</bdi>
          <span className={cn("primary-cta", packagesStyles.cta)}>
            {t("packages.cta")}
          </span>
        </div>
      </PackageBookingLink>
    );
  }

  return (
    <section
      id="packages"
      aria-labelledby="packages-title"
      className={packagesStyles.packages}
    >
      <h2 id="packages-title" className={packagesStyles.title}>
        {t("packagesTitle")}
      </h2>
      <p className={packagesStyles.subtitle}>
        {t("packagesSubtitle").replace(/\.$/, "")}
        <span className={packagesStyles.period}>.</span>
      </p>
      {hasGrid ? (
        <div
          className={cn(
            packagesStyles.grid,
            (!hasFeatured || !hasRemaining) && packagesStyles.gridSingle,
          )}
        >
          {hasFeatured ? (
            <div
              className={cn(
                packagesStyles.featured,
                isFeaturedCompact && packagesStyles.featuredCompact,
                isFeaturedSingle && packagesStyles.featuredSingle,
              )}
            >
              {featured.map(renderCard)}
            </div>
          ) : null}
          {hasRemaining ? (
            <div
              className={cn(
                packagesStyles.remaining,
                isRemainingSingle && packagesStyles.remainingSingle,
              )}
            >
              {alexandria ? renderCard(alexandria) : null}
              {stack.length > 0 ? (
                <div className={packagesStyles.stack}>
                  {stack.map(renderCard)}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {extra.length > 0 ? (
        <div className={packagesStyles.extraGrid}>{extra.map(renderCard)}</div>
      ) : null}
    </section>
  );
}
