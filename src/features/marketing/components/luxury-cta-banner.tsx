import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/layout/brand-mark";
import type { MarketingRoutePath } from "@/components/layout/nav-config";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface LuxuryCtaBannerProps {
  ctaHref?: MarketingRoutePath;
  ctaType?: "book" | "corporate";
}

/**
 * Shared bottom dark-gold CTA banner present across marketing pages.
 */
export async function LuxuryCtaBanner({
  ctaHref = "/booking",
  ctaType = "book",
}: LuxuryCtaBannerProps) {
  const [tMeta, tShared, tMedia] = await Promise.all([
    getTranslations("metadata"),
    getTranslations("shared"),
    getTranslations("mediaAlt"),
  ]);

  const asset = MARKETING_MEDIA.ctaLuxurySedan;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <MotionReveal>
          <div className="relative overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated">
            <Image
              src={asset.src}
              alt={tMedia(asset.altKey)}
              width={asset.width}
              height={asset.height}
              loading="lazy"
              sizes="(max-width: 1440px) 100vw, 1376px"
              className="h-80 w-full object-cover object-bottom sm:h-[26rem]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-canvas/90 via-canvas/70 to-canvas/85"
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6 text-center">
              <BrandMark brand={tMeta("brand")} />
              <h2 className="masar-display-lg max-w-2xl text-foreground-strong">
                {tShared("ctaTitle")}
              </h2>
              <Link
                href={ctaHref}
                className={cn(
                  buttonVariants({ variant: "primary", size: "lg" }),
                )}
              >
                {ctaType === "corporate"
                  ? tShared("ctaCorporate")
                  : tShared("ctaBook")}
              </Link>
            </div>
          </div>
        </MotionReveal>
      </Container>
    </section>
  );
}
