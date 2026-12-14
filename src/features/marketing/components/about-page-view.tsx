import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { LuxuryCtaBanner } from "@/features/marketing/components/luxury-cta-banner";
import { MarketingHero } from "@/features/marketing/components/marketing-hero";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { ServicePillarsBand } from "@/features/marketing/components/service-pillars-band";
import { TestimonialCarousel } from "@/features/marketing/components/testimonial-carousel";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";

/**
 * Complete About Us page view following the approved editorial composition.
 */
export async function AboutPageView() {
  const [t, tShared, tMedia] = await Promise.all([
    getTranslations("about"),
    getTranslations("shared"),
    getTranslations("mediaAlt"),
  ]);

  const heroAsset = MARKETING_MEDIA.heroChauffeur;
  const founderAsset = MARKETING_MEDIA.founderOffice;
  const portraitAsset = MARKETING_MEDIA.clientPortrait;

  const testimonials = [
    {
      quote: tShared("testimonials.quote1"),
      author: tShared("testimonials.author1"),
      role: tShared("testimonials.role1"),
    },
    {
      quote: tShared("testimonials.quote2"),
      author: tShared("testimonials.author2"),
      role: tShared("testimonials.role2"),
    },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      <MarketingHero
        asset={heroAsset}
        alt={tMedia(heroAsset.altKey)}
        title={t("heroTitle")}
        subtitle={t("heroSubtitle")}
        ctaLabel={t("heroCta")}
        ctaHref="/booking"
      />

      <section className="py-12 sm:py-16">
        <Container>
          <MotionReveal>
            <div className="rounded-[var(--radius-lg)] bg-brand-primary px-6 py-10 text-center text-brand-ink shadow-[var(--shadow-cta)] sm:px-12 sm:py-14">
              <h2 className="masar-display-lg text-brand-ink">
                {t("introTitle")}
              </h2>
              <p className="masar-body-lg mx-auto mt-4 max-w-3xl text-brand-ink/90">
                {t("introBody")}
              </p>
            </div>
          </MotionReveal>
        </Container>
      </section>

      <ServicePillarsBand />

      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <MotionReveal>
            <h2 className="masar-heading-lg text-center text-brand-primary">
              {t("founderTitle")}
            </h2>
          </MotionReveal>

          <div className="grid items-center gap-10 lg:grid-cols-2">
            <MotionReveal className="space-y-5 text-start">
              <p className="masar-body-lg text-foreground">{t("founderP1")}</p>
              <p className="masar-body text-foreground-muted">
                {t("founderP2")}
              </p>
              <p className="masar-body text-foreground-muted">
                {t("founderP3")}
              </p>
            </MotionReveal>

            <MotionReveal>
              <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated shadow-[var(--shadow-gold-glow)]">
                <Image
                  src={founderAsset.src}
                  alt={tMedia(founderAsset.altKey)}
                  width={founderAsset.width}
                  height={founderAsset.height}
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </MotionReveal>
          </div>
        </Container>
      </section>

      <TestimonialCarousel
        title={tShared("testimonialsTitle")}
        prevLabel={tShared("testimonialsPrev")}
        nextLabel={tShared("testimonialsNext")}
        items={testimonials}
        portraitSrc={portraitAsset.src}
        portraitWidth={portraitAsset.width}
        portraitHeight={portraitAsset.height}
        portraitAlt={tMedia(portraitAsset.altKey)}
      />

      <LuxuryCtaBanner />
    </main>
  );
}
