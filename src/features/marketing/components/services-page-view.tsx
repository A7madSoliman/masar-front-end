import Image from "next/image";
import { Car, Clock, Headphones, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { LuxuryCtaBanner } from "@/features/marketing/components/luxury-cta-banner";
import { MarketingHero } from "@/features/marketing/components/marketing-hero";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";

/**
 * Services catalog page showcasing 6 chauffeur service lines and 4 comfort standards.
 */
export async function ServicesPageView() {
  const [t, tMedia] = await Promise.all([
    getTranslations("services"),
    getTranslations("mediaAlt"),
  ]);

  const heroAsset = MARKETING_MEDIA.destDowntown;

  const cards = [
    {
      key: "airport",
      id: "point-to-point",
      asset: MARKETING_MEDIA.experienceAirport,
      title: t("cards.airportTitle"),
      body: t("cards.airportBody"),
    },
    {
      key: "executive",
      id: undefined,
      asset: MARKETING_MEDIA.heroChauffeur,
      title: t("cards.executiveTitle"),
      body: t("cards.executiveBody"),
    },
    {
      key: "hotels",
      id: undefined,
      asset: MARKETING_MEDIA.destOctober,
      title: t("cards.hotelsTitle"),
      body: t("cards.hotelsBody"),
    },
    {
      key: "city",
      id: "hourly",
      asset: MARKETING_MEDIA.destDowntown,
      title: t("cards.cityTitle"),
      body: t("cards.cityBody"),
    },
    {
      key: "intercity",
      id: undefined,
      asset: MARKETING_MEDIA.destNorthCoast,
      title: t("cards.intercityTitle"),
      body: t("cards.intercityBody"),
    },
    {
      key: "vip",
      id: undefined,
      asset: MARKETING_MEDIA.destAlexandria,
      title: t("cards.vipTitle"),
      body: t("cards.vipBody"),
    },
  ];

  const details = [
    {
      key: "one",
      icon: ShieldCheck,
      title: t("details.oneTitle"),
      body: t("details.oneBody"),
    },
    {
      key: "two",
      icon: Clock,
      title: t("details.twoTitle"),
      body: t("details.twoBody"),
    },
    {
      key: "three",
      icon: Car,
      title: t("details.threeTitle"),
      body: t("details.threeBody"),
    },
    {
      key: "four",
      icon: Headphones,
      title: t("details.fourTitle"),
      body: t("details.fourBody"),
    },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      <MarketingHero
        asset={heroAsset}
        alt={tMedia(heroAsset.altKey)}
        title={t("heroTitle")}
        subtitle={t("heroSubtitle")}
      />

      <section id="destinations" className="scroll-mt-24 py-16 sm:py-20">
        <Container className="space-y-10">
          <MotionReveal>
            <h2 className="masar-heading-lg text-center text-brand-primary">
              {t("gridTitle")}
            </h2>
          </MotionReveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card, idx) => (
              <MotionReveal key={card.key} delay={idx * 0.05}>
                <Card
                  id={card.id}
                  surface="dark"
                  padding="none"
                  className="scroll-mt-24 h-full overflow-hidden"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    <Image
                      src={card.asset.src}
                      alt={tMedia(card.asset.altKey)}
                      fill
                      loading="lazy"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <CardHeader className="p-6 text-start">
                    <CardTitle>{card.title}</CardTitle>
                    <CardDescription>{card.body}</CardDescription>
                  </CardHeader>
                </Card>
              </MotionReveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <MotionReveal>
            <div className="rounded-[var(--radius-lg)] bg-brand-primary px-6 py-10 text-brand-ink sm:px-10 sm:py-12">
              <h2 className="masar-heading-lg text-center text-brand-ink">
                {t("detailsTitle")}
              </h2>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {details.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Card
                      key={item.key}
                      surface="dark"
                      padding="sm"
                      className="text-center"
                    >
                      <CardHeader className="items-center text-center">
                        <span
                          aria-hidden="true"
                          className="mb-2 inline-flex size-12 items-center justify-center rounded-full border border-border-gold bg-brand-primary/15 text-brand-primary"
                        >
                          <Icon className="size-6" />
                        </span>
                        <CardTitle>{item.title}</CardTitle>
                        <CardDescription>{item.body}</CardDescription>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>
            </div>
          </MotionReveal>
        </Container>
      </section>

      <LuxuryCtaBanner ctaHref="/corporate" ctaType="corporate" />
    </main>
  );
}
