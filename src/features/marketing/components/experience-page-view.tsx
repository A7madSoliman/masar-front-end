import Image from "next/image";
import { Award, Clock, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { LuxuryCtaBanner } from "@/features/marketing/components/luxury-cta-banner";
import styles from "./experience-page.module.css";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";

/**
 * Service Experience page detailing hospitality, cabin comfort and precision standards.
 */
export async function ExperiencePageView() {
  const [t, tMedia] = await Promise.all([
    getTranslations("experience"),
    getTranslations("mediaAlt"),
  ]);

  const airportAsset = MARKETING_MEDIA.experienceAirport;
  const cabinAsset = MARKETING_MEDIA.experienceCabin;

  const standards = [
    {
      key: "one",
      icon: Clock,
      title: t("standards.oneTitle"),
      body: t("standards.oneBody"),
    },
    {
      key: "two",
      icon: Lock,
      title: t("standards.twoTitle"),
      body: t("standards.twoBody"),
    },
    {
      key: "three",
      icon: Award,
      title: t("standards.threeTitle"),
      body: t("standards.threeBody"),
    },
  ];

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.wave} aria-hidden="true" />
        <div className={styles.copy}>
          <h1>
            <span>{t("heroLead")}</span> {t("heroTitle")}
          </h1>
          <p>{t("heroSubtitle")}</p>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="space-y-16">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <MotionReveal>
              <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated shadow-[var(--shadow-gold-glow)]">
                <Image
                  src={airportAsset.src}
                  alt={tMedia(airportAsset.altKey)}
                  width={airportAsset.width}
                  height={airportAsset.height}
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </MotionReveal>

            <MotionReveal className="space-y-4 text-start">
              <h2 className="masar-heading-lg text-brand-primary">
                {t("hospitalityTitle")}
              </h2>
              <p className="masar-body-lg text-foreground-muted">
                {t("hospitalityBody")}
              </p>
            </MotionReveal>
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-2">
            <MotionReveal className="order-2 space-y-4 text-start lg:order-1">
              <h2 className="masar-heading-lg text-brand-primary">
                {t("comfortTitle")}
              </h2>
              <p className="masar-body-lg text-foreground-muted">
                {t("comfortBody")}
              </p>
            </MotionReveal>

            <MotionReveal className="order-1 lg:order-2">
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
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <MotionReveal>
            <div className="rounded-[var(--radius-lg)] bg-brand-primary px-6 py-10 text-brand-ink sm:px-10 sm:py-12">
              <h2 className="masar-heading-lg text-center text-brand-ink">
                {t("standardsTitle")}
              </h2>

              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {standards.map((item) => {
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
