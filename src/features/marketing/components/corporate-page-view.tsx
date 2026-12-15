import Image from "next/image";
import { Clock, FileText, LayoutDashboard, UserCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { LuxuryCtaBanner } from "@/features/marketing/components/luxury-cta-banner";
import { MarketingHero } from "@/features/marketing/components/marketing-hero";
import { MotionReveal } from "@/features/marketing/components/motion-primitives";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Corporate Solutions page view presenting enterprise pillars, packages and onboarding flow.
 */
export async function CorporatePageView() {
  const [t, tMedia] = await Promise.all([
    getTranslations("corporate"),
    getTranslations("mediaAlt"),
  ]);

  const heroAsset = MARKETING_MEDIA.corporateChauffeur;
  const corporateQuoteHref = {
    pathname: "/contact",
    query: { topic: "corporate" },
  } as const;

  const solutions = [
    {
      key: "one",
      icon: UserCheck,
      title: t("solutions.oneTitle"),
      body: t("solutions.oneBody"),
    },
    {
      key: "two",
      icon: Clock,
      title: t("solutions.twoTitle"),
      body: t("solutions.twoBody"),
    },
    {
      key: "three",
      icon: FileText,
      title: t("solutions.threeTitle"),
      body: t("solutions.threeBody"),
    },
    {
      key: "four",
      icon: LayoutDashboard,
      title: t("solutions.fourTitle"),
      body: t("solutions.fourBody"),
    },
  ];

  const packages = [
    {
      key: "one",
      asset: MARKETING_MEDIA.destNewCairo,
      title: t("packages.oneTitle"),
      body: t("packages.oneBody"),
    },
    {
      key: "two",
      asset: MARKETING_MEDIA.corporateChauffeur,
      title: t("packages.twoTitle"),
      body: t("packages.twoBody"),
    },
    {
      key: "three",
      asset: MARKETING_MEDIA.destOctober,
      title: t("packages.threeTitle"),
      body: t("packages.threeBody"),
    },
  ];

  const steps = [
    { num: "01", title: t("process.oneTitle"), body: t("process.oneBody") },
    { num: "02", title: t("process.twoTitle"), body: t("process.twoBody") },
    { num: "03", title: t("process.threeTitle"), body: t("process.threeBody") },
    { num: "04", title: t("process.fourTitle"), body: t("process.fourBody") },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      <MarketingHero
        asset={heroAsset}
        alt={tMedia(heroAsset.altKey)}
        title={t("heroTitle")}
        subtitle={t("heroSubtitle")}
        ctaLabel={t("heroCta")}
        ctaHref={corporateQuoteHref}
      />

      <section className="py-12 sm:py-16">
        <Container>
          <MotionReveal>
            <div className="rounded-[var(--radius-lg)] bg-brand-primary px-6 py-10 text-brand-ink sm:px-10 sm:py-12">
              <h2 className="masar-heading-lg text-center text-brand-ink">
                {t("solutionsTitle")}
              </h2>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {solutions.map((item) => {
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

      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <MotionReveal className="space-y-3 text-center">
            <Badge variant="brand" surface="dark">
              {t("packagesEyebrow")}
            </Badge>
            <h2 className="masar-heading-lg text-foreground-strong">
              {t("packagesTitle")}
            </h2>
          </MotionReveal>

          <div className="grid gap-6 md:grid-cols-3">
            {packages.map((pkg, idx) => (
              <MotionReveal key={pkg.key} delay={idx * 0.08}>
                <Card
                  surface="elevated"
                  padding="none"
                  className="flex h-full flex-col overflow-hidden"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    <Image
                      src={pkg.asset.src}
                      alt={tMedia(pkg.asset.altKey)}
                      fill
                      loading="lazy"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <CardHeader className="p-6 text-start">
                    <CardTitle>{pkg.title}</CardTitle>
                    <CardDescription>{pkg.body}</CardDescription>
                  </CardHeader>
                  <CardFooter className="mt-auto px-6 pb-6 pt-0">
                    <Link
                      href={corporateQuoteHref}
                      className={cn(
                        buttonVariants({ variant: "primary", size: "md" }),
                        "w-full",
                      )}
                    >
                      {t("packages.cta")}
                    </Link>
                  </CardFooter>
                </Card>
              </MotionReveal>
            ))}
          </div>
        </Container>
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
