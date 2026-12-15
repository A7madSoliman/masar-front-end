import Image from "next/image";
import type { ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import type { MarketingMediaAsset } from "@/features/marketing/data/media";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface MarketingHeroProps {
  asset: MarketingMediaAsset;
  alt: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  ctaHref?: ComponentProps<typeof Link>["href"];
}

/**
 * Shared full-bleed obsidian editorial hero banner for secondary marketing pages.
 */
export function MarketingHero({
  asset,
  alt,
  title,
  subtitle,
  ctaLabel,
  ctaHref,
}: MarketingHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-border bg-canvas py-16 sm:py-24 lg:py-28">
      <Image
        src={asset.src}
        alt={alt}
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        className="object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-canvas/80 via-canvas/70 to-canvas"
      />

      <Container className="relative space-y-6 text-center">
        <div className="mx-auto max-w-3xl space-y-4">
          <h1 className="masar-display-xl text-foreground-strong">{title}</h1>
          <p className="masar-body-lg mx-auto max-w-2xl text-foreground/90">
            {subtitle}
          </p>
        </div>

        {ctaLabel && ctaHref ? (
          <div>
            <Link
              href={ctaHref}
              className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
            >
              {ctaLabel}
            </Link>
          </div>
        ) : null}
      </Container>
    </section>
  );
}
