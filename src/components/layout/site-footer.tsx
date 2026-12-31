import Image from "next/image";
import { getTranslations } from "next-intl/server";
import {
  FOOTER_COMPANY_ITEMS,
  FOOTER_DESTINATION_KEYS,
} from "@/components/layout/nav-config";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import styles from "./site-footer.module.css";

const SOCIAL_CHANNELS = [
  {
    key: "facebook",
    label: "Facebook",
    src: "/icons/social-facebook.svg",
    width: 11,
    height: 18,
  },
  {
    key: "x",
    label: "X",
    src: "/icons/social-x.svg",
    width: 18,
    height: 18,
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    src: "/icons/social-whatsapp.svg",
    width: 24,
    height: 24,
  },
  {
    key: "instagram",
    label: "Instagram",
    src: "/icons/social-instagram.svg",
    width: 16,
    height: 18,
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    src: "/icons/social-linkedin.svg",
    width: 16,
    height: 18,
  },
] as const;

/**
 * Shared 4-column MASAR marketing footer with temporary MASAR brand lockup,
 * localized navigation columns, booking CTA, and legal bar.
 */
export async function SiteFooter() {
  const [tMeta, tNav, tFooter] = await Promise.all([
    getTranslations("metadata"),
    getTranslations("nav"),
    getTranslations("footer"),
  ]);

  const brand = tMeta("brand");

  return (
    <footer data-site-footer className={styles.footer}>
      <div aria-hidden="true" className={styles.topHairline} />
      <div className={styles.inner}>
        <div className={styles.main}>
          {/* Column 1: Brand Lockup + Social Channels + Desktop CTA */}
          <div className={styles.brandCol}>
            <Link href="/" className={styles.brandLink} aria-label={brand}>
              <span className={styles.brandLockup}>
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                  className={styles.brandMonogram}
                >
                  <rect width="64" height="64" rx="16" fill="#0E0E0E" />
                  <rect
                    x="1.5"
                    y="1.5"
                    width="61"
                    height="61"
                    rx="14.5"
                    stroke="#DBB882"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                  />
                  <path
                    d="M16 46V19.5C16 18.6716 16.6716 18 17.5 18H21.2C21.8256 18 22.391 18.3709 22.6396 18.9449L32 40.58L41.3604 18.9449C41.609 18.3709 42.1744 18 42.8 18H46.5C47.3284 18 48 18.6716 48 19.5V46H43V26.2L34.25 45.6C33.99 46.17 33.42 46.5 32.8 46.5H31.2C30.58 46.5 30.01 46.17 29.75 45.6L21 26.2V46H16Z"
                    fill="url(#masar-footer-brand-gold)"
                  />
                  <defs>
                    <linearGradient
                      id="masar-footer-brand-gold"
                      x1="16"
                      y1="18"
                      x2="48"
                      y2="46"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="#BF904E" />
                      <stop offset="0.52" stopColor="#F6E1B9" />
                      <stop offset="1" stopColor="#C39553" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className={styles.brandWordmark}>{brand}</span>
              </span>
            </Link>

            <ul
              aria-label={tFooter("socialLabel")}
              className={styles.socialList}
            >
              {SOCIAL_CHANNELS.map((channel) => (
                <li key={channel.key} className={styles.socialItem}>
                  <span
                    role="img"
                    aria-label={channel.label}
                    title={tFooter("socialLabel")}
                  >
                    <Image
                      src={channel.src}
                      alt=""
                      width={channel.width}
                      height={channel.height}
                      unoptimized
                      className={styles.socialIcon}
                    />
                  </span>
                </li>
              ))}
            </ul>

            <Link
              href="/booking"
              className={cn("primary-cta", styles.ctaButton, styles.ctaDesktop)}
            >
              {tNav("bookNow")}
            </Link>
          </div>

          {/* Navigation Columns */}
          <div className={styles.columns}>
            <div className={cn(styles.column, styles.colCompany)}>
              <h2 className={styles.colHeading}>{tFooter("companyHeading")}</h2>
              <ul className={styles.linkList}>
                {FOOTER_COMPANY_ITEMS.map((item) => (
                  <li key={item.key}>
                    <Link href={item.href} className={styles.navLink}>
                      {tNav(`items.${item.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className={cn(styles.column, styles.colDestinations)}>
              <h2 className={styles.colHeading}>
                {tFooter("destinationsHeading")}
              </h2>
              <ul className={cn(styles.linkList, styles.destinationsList)}>
                {FOOTER_DESTINATION_KEYS.map((destKey) => (
                  <li key={destKey}>
                    <Link
                      href={`/services#destination-${destKey}`}
                      className={styles.navLink}
                    >
                      {tFooter(`destinations.${destKey}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className={cn(styles.column, styles.colServices)}>
              <h2 className={styles.colHeading}>
                {tFooter("servicesHeading")}
              </h2>
              <ul className={styles.linkList}>
                <li>
                  <Link
                    href="/services#point-to-point"
                    className={styles.navLink}
                  >
                    {tFooter("services.transfers")}
                  </Link>
                </li>
                <li>
                  <Link href="/services#hourly" className={styles.navLink}>
                    {tFooter("services.hourly")}
                  </Link>
                </li>
                <li>
                  <Link href="/corporate" className={styles.navLink}>
                    {tFooter("services.corporate")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <Link
            href="/booking"
            className={cn("primary-cta", styles.ctaButton, styles.ctaMobile)}
          >
            {tNav("bookNow")}
          </Link>
        </div>

        {/* Bottom Legal Bar */}
        <div className={styles.legalWrap}>
          <div aria-hidden="true" className={styles.legalDivider} />
          <div className={styles.legalRow}>
            <div className={styles.legalLinks}>
              <Link href="/terms" className={styles.legalLink}>
                {tFooter("terms")}
              </Link>
              <Link href="/privacy" className={styles.legalLink}>
                {tFooter("privacy")}
              </Link>
            </div>
            <p className={styles.copyright}>{tFooter("copyright")}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
