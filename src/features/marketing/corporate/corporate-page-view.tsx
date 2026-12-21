import { CorporateReveal } from "./corporate-reveal";
import styles from "./corporate-page.module.css";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { HomeClosing } from "../home/home-closing";
import { Link } from "@/lib/i18n/navigation";

/**
 * Corporate Solutions page view presenting enterprise pillars, packages and onboarding flow.
 */
export async function CorporatePageView() {
  const [t, shared, meta] = await Promise.all([
    getTranslations("corporate"),
    getTranslations("shared"),
    getTranslations("metadata"),
  ]);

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
    ["one", "request"],
    ["two", "consult"],
    ["three", "plan"],
    ["four", "start"],
  ] as const;

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <section className={styles.hero} aria-labelledby="corporate-heading">
        <div>
          <h1 id="corporate-heading">{t("heroTitle")}</h1>
          <p>{t("heroSubtitle")}</p>
        </div>
        <Link href={corporateQuoteHref} className={styles.quote}>
          <span className="primary-cta">{t("heroCta")}</span>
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
              <Link className="primary-cta" href={corporateQuoteHref}>
                {t("packages.cta")}
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.section} aria-labelledby="process-title">
        <CorporateReveal className={styles.label}>
          {t("processEyebrow")}
        </CorporateReveal>
        <h2 id="process-title">{t("processTitle")}</h2>
        <ol className={styles.steps}>
          {steps.map(([key, icon]) => (
            <li key={key}>
              <span>
                <Image
                  src={`/images/marketing/corporate/${icon}.svg`}
                  width={50}
                  height={50}
                  alt=""
                />
              </span>
              <div>
                <h3>{t(`process.${key}Title`)}</h3>
                <p>{t(`process.${key}Body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <HomeClosing
        brand={meta("brand")}
        title={shared("ctaTitle")}
        action={shared("ctaBook")}
        desktopCorporateAction={shared("ctaCorporate")}
        desktopCorporateHref={corporateQuoteHref}
      />
    </main>
  );
}
