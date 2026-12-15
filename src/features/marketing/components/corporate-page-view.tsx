import { CorporateReveal } from "./corporate-reveal";
import styles from "./corporate-page.module.css";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { LuxuryCtaBanner } from "@/features/marketing/components/luxury-cta-banner";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { Link } from "@/lib/i18n/navigation";

/**
 * Corporate Solutions page view presenting enterprise pillars, packages and onboarding flow.
 */
export async function CorporatePageView() {
  const t = await getTranslations("corporate");

  const corporateQuoteHref = {
    pathname: "/contact",
    query: { topic: "corporate" },
  } as const;

  const solutions = [
    ["four", "dashboard"],
    ["three", "billing"],
    ["two", "priority"],
    ["one", "driver"],
  ] as const;
  const packages = [
    ["one", "executive"],
    ["two", "delegations"],
    ["three", "operations"],
  ] as const;
  const steps = [
    { num: "01", title: t("process.oneTitle"), body: t("process.oneBody") },
    { num: "02", title: t("process.twoTitle"), body: t("process.twoBody") },
    { num: "03", title: t("process.threeTitle"), body: t("process.threeBody") },
    { num: "04", title: t("process.fourTitle"), body: t("process.fourBody") },
  ];

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <section className={styles.hero} aria-labelledby="corporate-heading">
        <div>
          <h1 id="corporate-heading">{t("heroTitle")}</h1>
          <p>{t("heroSubtitle")}</p>
        </div>
        <Link href={corporateQuoteHref} className={styles.quote}>
          <span>{t("heroCta")}</span>
        </Link>
      </section>
      <section className={styles.solutions} aria-labelledby="solutions-title">
        <h2 id="solutions-title">{t("solutionsTitle")}</h2>
        <CorporateReveal className={styles.benefits}>
          {solutions.map(([key, icon]) => (
            <article key={key}>
              <Image
                src={`/images/marketing/corporate/${icon}.webp`}
                width={100}
                height={100}
                alt=""
              />
              <h3>{t(`solutions.${key}Title`)}</h3>
              <p>{t(`solutions.${key}Body`)}</p>
            </article>
          ))}
        </CorporateReveal>
      </section>
      <section className={styles.section} aria-labelledby="packages-title">
        <CorporateReveal className={styles.label}>
          {t("packagesEyebrow")}
        </CorporateReveal>
        <h2 id="packages-title">{t("packagesTitle")}</h2>
        <div className={styles.packages}>
          {packages.map(([key, image]) => (
            <article key={key} className={styles.package}>
              <CorporateReveal className={styles.photo}>
                <Image
                  src={`/images/marketing/corporate/${image}.webp`}
                  alt=""
                  fill
                  sizes="(min-width:1024px) 31vw, 100vw"
                />
              </CorporateReveal>
              <h3>{t(`packages.${key}Title`)}</h3>
              <p>{t(`packages.${key}Body`)}</p>
              <Link href={corporateQuoteHref}>{t("packages.cta")}</Link>
            </article>
          ))}
        </div>
      </section>
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <MotionReveal className="space-y-3 text-center">
            <Badge variant="brand" surface="dark">
              {t("processEyebrow")}
            </Badge>
            <h2 className="masar-heading-lg text-foreground-strong">
              {t("processTitle")}
            </h2>
          </MotionReveal>

          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, idx) => (
              <MotionReveal key={step.num} delay={idx * 0.06}>
                <li className="h-full">
                  <Card
                    surface="dark"
                    padding="sm"
                    className="h-full text-start"
                  >
                    <CardContent className="space-y-3 pt-0">
                      <span className="inline-flex size-10 items-center justify-center rounded-full border border-brand-primary/60 bg-brand-primary/15 font-display text-sm font-bold text-brand-primary">
                        {step.num}
                      </span>
                      <h3 className="masar-heading-sm text-foreground-strong">
                        {step.title}
                      </h3>
                      <p className="text-sm text-foreground-muted">
                        {step.body}
                      </p>
                    </CardContent>
                  </Card>
                </li>
              </MotionReveal>
            ))}
          </ol>
        </Container>
      </section>

      <LuxuryCtaBanner ctaHref="/contact" ctaType="corporate" />
    </main>
  );
}
