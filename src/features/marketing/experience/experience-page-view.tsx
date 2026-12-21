import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { HomeClosing } from "../home/home-closing";
import styles from "./experience-page.module.css";
import { CorporateReveal as Reveal } from "../corporate/corporate-reveal";
import { MARKETING_MEDIA } from "../data/media";

/**
 * Service Experience page detailing hospitality, cabin comfort and precision standards.
 */
export async function ExperiencePageView() {
  const [t, tMedia, shared, meta] = await Promise.all([
    getTranslations("experience"),
    getTranslations("mediaAlt"),
    getTranslations("shared"),
    getTranslations("metadata"),
  ]);

  const stories = [
    ["hospitality", MARKETING_MEDIA.experienceAirport],
    ["comfort", MARKETING_MEDIA.experienceCabin],
  ] as const;
  const standards = [
    ["three", "driver"],
    ["two", "lock"],
    ["one", "clock"],
  ] as const;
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
                sizes="(min-width: 1440px) 625px, (min-width: 1024px) 46vw, (min-width: 660px) 625px, 100vw"
              />
            </div>
          </Reveal>
        ))}
      </div>
      <section className={styles.standards} aria-labelledby="standards-title">
        <Reveal className={styles.panel}>
          <h2 id="standards-title">{t("standardsTitle")}</h2>
          <ul>
            {standards.map(([key, icon]) => (
              <li key={key}>
                <span aria-hidden="true" className={styles[icon]} />
                <h3>{t(`standards.${key}Title`)}</h3>
                <p>{t(`standards.${key}Body`)}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>
      <HomeClosing
        brand={meta("brand")}
        title={shared("ctaTitle")}
        action={shared("ctaBook")}
        desktopCorporateAction={shared("ctaCorporate")}
        desktopCorporateHref={{
          pathname: "/contact",
          query: { topic: "corporate" },
        }}
      />
    </main>
  );
}
