import { Clock, Crown, Shield } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";

/**
 * Shared "Why Choose MASAR?" 3-pillar cards paired with the champagne-gold commitment band.
 */
export async function ServicePillarsBand() {
  const t = await getTranslations("shared");

  const pillars = [
    {
      key: "privacy",
      icon: Shield,
      title: t("pillars.privacyTitle"),
      body: t("pillars.privacyBody"),
    },
    {
      key: "punctuality",
      icon: Clock,
      title: t("pillars.punctualityTitle"),
      body: t("pillars.punctualityBody"),
    },
    {
      key: "prestige",
      icon: Crown,
      title: t("pillars.prestigeTitle"),
      body: t("pillars.prestigeBody"),
    },
  ];

  const commitments = [
    {
      key: "one",
      title: t("commitments.oneTitle"),
      body: t("commitments.oneBody"),
    },
    {
      key: "two",
      title: t("commitments.twoTitle"),
      body: t("commitments.twoBody"),
    },
    {
      key: "three",
      title: t("commitments.threeTitle"),
      body: t("commitments.threeBody"),
    },
  ];

  return (
    <section className="py-16 sm:py-20">
      <Container className="space-y-12">
        <MotionReveal>
          <h2 className="masar-heading-lg text-center text-brand-primary">
            {t("pillarsTitle")}
          </h2>
        </MotionReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {pillars.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <MotionReveal key={pillar.key} delay={index * 0.08}>
                <Card surface="dark" className="h-full text-center">
                  <CardHeader className="items-center text-center">
                    <span
                      aria-hidden="true"
                      className="mb-3 inline-flex size-14 items-center justify-center rounded-full border border-border-gold bg-brand-primary/15 text-brand-primary"
                    >
                      <Icon className="size-7" />
                    </span>
                    <CardTitle>{pillar.title}</CardTitle>
                    <CardDescription>{pillar.body}</CardDescription>
                  </CardHeader>
                </Card>
              </MotionReveal>
            );
          })}
        </div>

        <MotionReveal>
          <div className="rounded-[var(--radius-lg)] bg-brand-primary px-6 py-8 text-brand-ink shadow-[var(--shadow-cta)] sm:px-10 sm:py-10">
            <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_2fr]">
              <h3 className="masar-heading-md text-brand-ink text-start">
                {t("commitmentsHeading")}
              </h3>
              <div className="grid gap-6 sm:grid-cols-3">
                {commitments.map((item) => (
                  <div
                    key={item.key}
                    className="space-y-1 border-s border-brand-ink/20 ps-4 text-start"
                  >
                    <p className="text-base font-bold text-brand-ink">
                      {item.title}
                    </p>
                    <p className="text-sm text-brand-ink/85">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </MotionReveal>
      </Container>
    </section>
  );
}
