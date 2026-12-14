import styles from "./home-hero.module.css";
import Image, { getImageProps } from "next/image";
import { Building2, CheckCircle2, Clock, MapPin } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { HeroBookingBar } from "@/features/marketing/components/hero-booking-bar";
import { LuxuryCtaBanner } from "@/features/marketing/components/luxury-cta-banner";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { ServicePillarsBand } from "@/features/marketing/components/service-pillars-band";
import { TestimonialCarousel } from "@/features/marketing/components/testimonial-carousel";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";
import type { AppLocale } from "@/lib/i18n/routing";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Complete 8-section MASAR marketing homepage view.
 */
export async function HomePageView() {
  const [locale, t, tShared, tMedia] = await Promise.all([
    getLocale(),
    getTranslations("home"),
    getTranslations("shared"),
    getTranslations("mediaAlt"),
  ]);

  const packages = [
    {
      key: "pyramids",
      title: t("packages.pyramids"),
      asset: MARKETING_MEDIA.destPyramids,
      gridClass: "md:col-span-2",
    },
    {
      key: "alexandria",
      title: t("packages.alexandria"),
      asset: MARKETING_MEDIA.destAlexandria,
      gridClass: "lg:row-span-2",
    },
    {
      key: "october",
      title: t("packages.october"),
      asset: MARKETING_MEDIA.destOctober,
      gridClass: "",
    },
    {
      key: "newCairo",
      title: t("packages.newCairo"),
      asset: MARKETING_MEDIA.destNewCairo,
      gridClass: "",
    },
    {
      key: "northCoast",
      title: t("packages.northCoast"),
      asset: MARKETING_MEDIA.destNorthCoast,
      gridClass: "",
    },
    {
      key: "downtown",
      title: t("packages.downtown"),
      asset: MARKETING_MEDIA.destDowntown,
      gridClass: "",
    },
  ];

  const servicePillars = [
    {
      key: "point",
      icon: MapPin,
      title: t("servicePillars.pointTitle"),
      body: t("servicePillars.pointBody"),
    },
    {
      key: "hourly",
      icon: Clock,
      title: t("servicePillars.hourlyTitle"),
      body: t("servicePillars.hourlyBody"),
    },
    {
      key: "corporate",
      icon: Building2,
      title: t("servicePillars.corporateTitle"),
      body: t("servicePillars.corporateBody"),
    },
  ];

  const howSteps = [
    {
      step: "01",
      title: t("howSteps.oneTitle"),
      body: t("howSteps.oneBody"),
    },
    {
      step: "02",
      title: t("howSteps.twoTitle"),
      body: t("howSteps.twoBody"),
    },
    {
      step: "03",
      title: t("howSteps.threeTitle"),
      body: t("howSteps.threeBody"),
    },
  ];

  const corporatePoints = [
    t("corporatePoints.one"),
    t("corporatePoints.two"),
    t("corporatePoints.three"),
    t("corporatePoints.four"),
    t("corporatePoints.five"),
  ];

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

  const heroAsset = MARKETING_MEDIA.heroChauffeur;
  const heroMobileAsset = MARKETING_MEDIA.heroChauffeurMobile;
  const heroAlt = tMedia(heroAsset.altKey);
  const {
    props: { srcSet: heroMobileSrcSet },
  } = getImageProps({
    alt: heroAlt,
    src: heroMobileAsset.src,
    width: heroMobileAsset.width,
    height: heroMobileAsset.height,
    sizes: "100vw",
    quality: 88,
  });
  const {
    props: { srcSet: heroDesktopSrcSet, ...heroDesktopImgProps },
  } = getImageProps({
    alt: heroAlt,
    src: heroAsset.src,
    width: heroAsset.width,
    height: heroAsset.height,
    sizes: "100vw",
    quality: 88,
  });
  const cabinAsset = MARKETING_MEDIA.experienceCabin;
  const corpAsset = MARKETING_MEDIA.corporateChauffeur;
  const portraitAsset = MARKETING_MEDIA.clientPortrait;

  return (
    <main id="main-content" tabIndex={-1}>
      {/* 1. Hero + Booking Bar */}
      <section data-home-hero className={styles.hero}>
        <picture className={styles.picture}>
          <source
            media="(max-width: 639px)"
            srcSet={heroMobileSrcSet}
            sizes="100vw"
          />
          <source
            media="(min-width: 640px)"
            srcSet={heroDesktopSrcSet}
            sizes="100vw"
          />
          <img
            {...heroDesktopImgProps}
            alt={heroAlt}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className={styles.photo}
          />
        </picture>
        <div aria-hidden="true" className={styles.scrim} />
        <div className={styles.content}>
          <div className={styles.copy}>
            <h1>{t("heroTitle")}</h1>
            <p>{t("heroSubtitle")}</p>
          </div>

          <HeroBookingBar
            locale={locale as AppLocale}
            labels={{
              modeLabel: t("bookingBar.modeLabel"),
              pointToPoint: t("bookingBar.pointToPoint"),
              hourly: t("bookingBar.hourly"),
              pickupLabel: t("bookingBar.pickupLabel"),
              pickupPlaceholder: t("bookingBar.pickupPlaceholder"),
              destinationLabel: t("bookingBar.destinationLabel"),
              destinationPlaceholder: t("bookingBar.destinationPlaceholder"),
              hoursLabel: t("bookingBar.hoursLabel"),
              hoursPlaceholder: t("bookingBar.hoursPlaceholder"),
              dateLabel: t("bookingBar.dateLabel"),
              timeLabel: t("bookingBar.timeLabel"),
              submit: t("bookingBar.submit"),
              previewNotice: t("bookingBar.previewNotice"),
            }}
          />
        </div>
      </section>

      {/* 2. Executive Mobility Packages Bento Grid */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <MotionReveal className="space-y-3 text-center">
            <h2 className="masar-display-lg text-brand-primary">
              {t("packagesTitle")}
            </h2>
            <p className="masar-body-lg mx-auto max-w-2xl text-foreground-muted">
              {t("packagesSubtitle")}
            </p>
          </MotionReveal>

          <div className="grid auto-rows-[16rem] gap-5 md:grid-cols-2 lg:grid-cols-4">
            {packages.map((pkg, idx) => (
              <MotionReveal
                key={pkg.key}
                delay={idx * 0.05}
                className={cn("h-full", pkg.gridClass)}
              >
                <Link
                  href="/booking"
                  className="group relative block h-full overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface"
                >
                  <Image
                    src={pkg.asset.src}
                    alt={tMedia(pkg.asset.altKey)}
                    fill
                    loading="lazy"
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-[var(--duration-slow)] ease-[var(--ease-luxury)] motion-safe:group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/45 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-start">
                    <div className="space-y-1.5">
                      <h3 className="masar-heading-sm text-foreground-strong">
                        {pkg.title}
                      </h3>
                      <span className="inline-block text-xs font-semibold text-brand-primary underline-offset-4 group-hover:underline">
                        {t("packages.cta")}
                      </span>
                    </div>
                  </div>
                </Link>
              </MotionReveal>
            ))}
          </div>
        </Container>
      </section>

      {/* 3. Three Service Pillars */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <MotionReveal>
            <h2 className="masar-heading-lg text-center text-brand-primary">
              {t("servicePillarsTitle")}
            </h2>
          </MotionReveal>

          <div className="grid gap-6 md:grid-cols-3">
            {servicePillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <MotionReveal key={pillar.key} delay={idx * 0.08}>
                  <Card surface="elevated" className="h-full text-center">
                    <CardHeader className="items-center text-center">
                      <span
                        aria-hidden="true"
                        className="mb-3 inline-flex size-16 items-center justify-center rounded-full border border-brand-primary/50 bg-brand-primary/15 text-brand-primary"
                      >
                        <Icon className="size-8" />
                      </span>
                      <Badge variant="brand" surface="dark">
                        {pillar.title}
                      </Badge>
                      <CardDescription className="pt-2">
                        {pillar.body}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </MotionReveal>
              );
            })}
          </div>
        </Container>
      </section>

      {/* 4. How It Works */}
      <section className="py-16 sm:py-20">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <MotionReveal>
              <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated shadow-[var(--shadow-gold-glow)]">
                <Image
                  src={cabinAsset.src}
                  alt={tMedia(cabinAsset.altKey)}
                  width={cabinAsset.width}
                  height={cabinAsset.height}
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </MotionReveal>

            <MotionReveal className="space-y-8 text-start">
              <h2 className="masar-heading-lg text-brand-primary">
                {t("howTitle")}
              </h2>

              <ol className="space-y-6">
                {howSteps.map((item) => (
                  <li key={item.step} className="flex items-start gap-4">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-brand-primary/60 bg-brand-primary/15 font-display text-sm font-bold text-brand-primary">
                      {item.step}
                    </span>
                    <div className="space-y-1">
                      <h3 className="masar-heading-sm text-foreground-strong">
                        {item.title}
                      </h3>
                      <p className="masar-body text-sm text-foreground-muted">
                        {item.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </MotionReveal>
          </div>
        </Container>
      </section>

      {/* 5. Why Choose Us + Commitments Gold Band */}
      <ServicePillarsBand />

      {/* 6. Corporate Solutions Highlight */}
      <section className="py-16 sm:py-20">
        <Container>
          <MotionReveal>
            <div className="relative overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated">
              <Image
                src={corpAsset.src}
                alt={tMedia(corpAsset.altKey)}
                fill
                loading="lazy"
                sizes="(max-width: 1440px) 100vw, 1376px"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-canvas/95 via-canvas/80 to-canvas/65 rtl:bg-gradient-to-l"
              />

              <div className="relative grid gap-8 p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
                <div className="space-y-4 text-start">
                  <Badge variant="brand" surface="dark">
                    {t("corporateEyebrow")}
                  </Badge>
                  <h2 className="masar-display-lg text-foreground-strong">
                    {t("corporateTitle")}
                  </h2>
                  <div className="pt-2">
                    <Link
                      href="/corporate"
                      className={cn(
                        buttonVariants({ variant: "primary", size: "lg" }),
                      )}
                    >
                      {t("corporateCta")}
                    </Link>
                  </div>
                </div>

                <ul className="space-y-3 text-start">
                  {corporatePoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-border-gold bg-surface/85 px-4 py-3 backdrop-blur-sm"
                    >
                      <CheckCircle2
                        aria-hidden="true"
                        className="size-5 shrink-0 text-brand-primary"
                      />
                      <span className="text-sm font-medium text-foreground">
                        {point}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </MotionReveal>
        </Container>
      </section>

      {/* 7. Client Testimonials */}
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

      {/* 8. Bottom Luxury CTA Banner */}
      <LuxuryCtaBanner />
    </main>
  );
}
