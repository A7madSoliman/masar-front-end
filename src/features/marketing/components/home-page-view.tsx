import packages from "./home-packages.module.css";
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

      <HomePackages />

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

async function HomePackages() {
  const t = await getTranslations("home");
  const locale = await getLocale();
  // Static design preview only. No fare is submitted to booking.
  const price = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(120);
  function card(
    route:
      "pyramids" | "coast" | "settlement" | "alexandria" | "october" | "ramses",
  ) {
    return (
      <Link href="/booking" className={cn(packages.card, packages[route])}>
        <Image
          src={`/images/marketing/packages/${route}.webp`}
          alt=""
          fill
          loading="lazy"
          sizes={
            route === "pyramids"
              ? "(max-width: 640px) 100vw, 620px"
              : "(max-width: 640px) 65vw, 610px"
          }
        />
        <div className={packages.caption}>
          <h3>{t(`packages.${route}`)}</h3>
          <bdi className={packages.price}>{price}</bdi>
          <span className={packages.cta}>{t("packages.cta")}</span>
        </div>
      </Link>
    );
  }
  return (
    <section aria-labelledby="packages-title" className={packages.packages}>
      <h2 id="packages-title" className={packages.title}>
        {t("packagesTitle")}
      </h2>
      <p className={packages.subtitle}>
        {t("packagesSubtitle").replace(/\.$/, "")}
        <span className={packages.period}>.</span>
      </p>
      <div className={packages.grid}>
        <div className={packages.featured}>
          {card("pyramids")}
          {card("coast")}
          {card("settlement")}
        </div>
        <div className={packages.remaining}>
          {card("alexandria")}
          <div className={packages.stack}>
            {card("october")}
            {card("ramses")}
          </div>
        </div>
      </div>
    </section>
  );
}
