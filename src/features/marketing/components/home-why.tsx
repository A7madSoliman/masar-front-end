import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { HomeWhyEntrance } from "./home-why-entrance";
import styles from "./home-why.module.css";

const benefits = [
  { key: "privacy", width: 64, height: 82 },
  { key: "precision", width: 75, height: 81 },
  { key: "prestige", width: 115, height: 74 },
] as const;

export async function HomeWhy() {
  const t = await getTranslations("home.why");
  const shared = await getTranslations("shared");
  return (
    <section className={styles.section} aria-labelledby="why-heading">
      <HomeWhyEntrance>
        <h2 id="why-heading">{t("heading")}</h2>
        <div className={styles.features}>
          {benefits.map(({ key, width, height }) => (
            <div key={key} data-benefit={key}>
              <Image
                src={`/images/marketing/why-${key}.webp`}
                alt=""
                width={width}
                height={height}
                unoptimized
              />
              <h3>{t(`${key}.title`)}</h3>
              <p>{t(`${key}.body`)}</p>
            </div>
          ))}
        </div>
        <div className={styles.band}>
          <span aria-hidden="true" className={styles.watermark}>
            MASAR
          </span>
          <h3>
            <span>{shared("commitmentsHeading")}</span>
          </h3>
          <dl>
            {benefits.map(({ key }) => (
              <div key={key}>
                <dt>{t(`${key}.value`)}</dt>
                <dd>{t(`${key}.label`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </HomeWhyEntrance>
    </section>
  );
}
