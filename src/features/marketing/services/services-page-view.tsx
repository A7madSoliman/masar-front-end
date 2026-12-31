import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { FOOTER_DESTINATION_KEYS } from "@/components/layout/nav-config";
import { HomeClosing } from "../home/home-closing";
import styles from "./services-page.module.css";

const services = [
  "airport",
  "executive",
  "hotels",
  "city",
  "intercity",
  "vip",
] as const;
const anchors: Partial<Record<(typeof services)[number], string>> = {
  airport: "point-to-point",
  city: "hourly",
};
const standards = [
  ["one", "safety"],
  ["two", "time"],
  ["three", "fleet"],
  ["four", "support"],
] as const;

export async function ServicesPageView() {
  const [t, shared, meta] = await Promise.all([
    getTranslations("services"),
    getTranslations("shared"),
    getTranslations("metadata"),
  ]);
  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <section className={styles.hero} aria-labelledby="services-heading">
        <div className={styles.copy}>
          <h1 id="services-heading">
            <span>{t("heroTitle")}</span> {t("heroLine")}
          </h1>
          <p>{t("heroSubtitle")}</p>
        </div>
      </section>
      <section
        id="services-catalog"
        className={styles.catalog}
        aria-labelledby="services-title"
      >
        <h2 id="services-title">{t("gridTitle")}</h2>
        <div className={styles.grid}>
          {services.map((key) => (
            <article key={key} id={anchors[key]}>
              <Image
                src={`/images/marketing/services/${key}.webp`}
                alt=""
                width={864}
                height={600}
                sizes="(min-width: 1440px) 432px, (min-width: 1100px) 31vw, (min-width: 768px) 47vw, 100vw"
              />
              <h3>{t(`cards.${key}Title`)}</h3>
              <p>{t(`cards.${key}Body`)}</p>
            </article>
          ))}
        </div>
      </section>
      <section
        id="destinations"
        className={styles.destinations}
        aria-labelledby="destinations-title"
      >
        <div className={styles.destinationsHeader}>
          <h2 id="destinations-title">{t("destinations.title")}</h2>
          <p>{t("destinations.subtitle")}</p>
        </div>
        <ul className={styles.destinationsGrid}>
          {FOOTER_DESTINATION_KEYS.map((city) => (
            <li
              key={city}
              id={`destination-${city}`}
              className={styles.destinationCard}
            >
              <h3>{t(`destinations.cities.${city}.name`)}</h3>
              <p>{t(`destinations.cities.${city}.body`)}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.details} aria-labelledby="standards-title">
        <h2 id="standards-title">{t("detailsTitle")}</h2>
        <div className={styles.grid}>
          {standards.map(([key, icon]) => (
            <article key={key}>
              <Image
                src={`/images/marketing/services/${icon}.webp`}
                alt=""
                width={100}
                height={100}
              />
              <h3>{t(`details.${key}Title`)}</h3>
              <p>{t(`details.${key}Body`)}</p>
            </article>
          ))}
        </div>
      </section>
      <HomeClosing
        brand={meta("brand")}
        title={shared("ctaTitle")}
        action={shared("ctaBook")}
        desktopCorporateAction={shared("ctaCorporate")}
      />
    </main>
  );
}
