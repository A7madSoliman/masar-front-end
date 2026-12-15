import { MotionReveal } from "./motion-primitives";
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
import { CorporateReveal as Reveal } from "./corporate-reveal";
import { MARKETING_MEDIA } from "../data/media";

/**
 * Service Experience page detailing hospitality, cabin comfort and precision standards.
 */
export async function ExperiencePageView() {
  const [t, tMedia] = await Promise.all([
    getTranslations("experience"),
    getTranslations("mediaAlt"),
  ]);

  const stories = [
    ["hospitality", MARKETING_MEDIA.experienceAirport],
    ["comfort", MARKETING_MEDIA.experienceCabin],
  ] as const;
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

      <div className={styles.stories}>
        {stories.map(([key, asset]) => (
          <Reveal className={styles.story} key={key}>
            <div>
              <h2>{t(`${key}Title`)}</h2>
              <p>{t(`${key}Body`)}</p>
            </div>
            <div className={styles.photo}>
              <Image
                src={asset.src}
                width={asset.width}
                height={asset.height}
                alt={tMedia(asset.altKey)}
                sizes="(min-width: 1024px) 46vw, (min-width: 660px) 625px, 100vw"
              />
            </div>
          </Reveal>
        ))}
      </div>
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
