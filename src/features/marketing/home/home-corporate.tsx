import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { CorporateEntrance } from "../corporate/corporate-entrance";
import { Link } from "@/lib/i18n/navigation";
import styles from "./home-corporate.module.css";

const benefits = [
  ["one", "contracts"],
  ["two", "manager"],
  ["three", "reports"],
  ["four", "pricing"],
  ["five", "transport"],
] as const;

export async function HomeCorporate() {
  const t = await getTranslations("home");
  return (
    <CorporateEntrance>
      <div className={styles.stage}>
        <div className={styles.glow} />
        <div className={styles.scene}>
          <picture className={styles.photo}>
            <source
              media="(min-width: 64rem)"
              srcSet="/images/marketing/business-desktop.webp"
            />
            <Image
              unoptimized
              width={2752}
              height={1920}
              alt=""
              src="/images/marketing/business-mobile.webp"
            />
          </picture>
          <div className={styles.frame} />
          <div className={styles.fade} />
        </div>
        <h2 id="corporate-heading">
          <span>{t("corporateEyebrow")}</span>
          <span>{t("corporateTitle")}</span>
        </h2>
        <ul>
          {benefits.map(([key, asset]) => (
            <li key={key}>
              <Image
                unoptimized
                width={64}
                height={64}
                alt=""
                src={`/images/marketing/business-${asset}.webp`}
              />
              <span>{t(`corporatePoints.${key}`)}</span>
            </li>
          ))}
        </ul>
        <div className={styles.glass}>
          <Link
            className="primary-cta"
            href={{ pathname: "/contact", query: { topic: "corporate" } }}
          >
            {t("corporateCta")}
          </Link>
        </div>
      </div>
    </CorporateEntrance>
  );
}
