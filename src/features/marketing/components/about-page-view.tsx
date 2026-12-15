import Image, { getImageProps } from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/layout/brand-mark";
import { HomeClosing } from "@/features/marketing/components/home-closing";
import { HomeTestimonials } from "@/features/marketing/components/home-testimonials";
import { HomeWhy } from "@/features/marketing/components/home-why";
import { Link } from "@/lib/i18n/navigation";
import styles from "./about-page.module.css";

/**
 * Responsive About Us page view matching the desktop and mobile Figma designs.
 */
export async function AboutPageView() {
  const [locale, t, tHome, tShared, tMedia, tMeta] = await Promise.all([
    getLocale(),
    getTranslations("about"),
    getTranslations("home"),
    getTranslations("shared"),
    getTranslations("mediaAlt"),
    getTranslations("metadata"),
  ]);

  const localeDir = locale === "ar" ? "rtl" : "ltr";
  const heroAlt = tMedia("heroChauffeur");

  const {
    props: { srcSet: heroMobileSrcSet },
  } = getImageProps({
    alt: heroAlt,
    src: "/images/marketing/about/hero-mobile.jpg",
    width: 2444,
    height: 2337,
    sizes: "100vw",
    quality: 88,
  });

  const {
    props: { srcSet: heroDesktopSrcSet, ...heroDesktopImgProps },
  } = getImageProps({
    alt: heroAlt,
    src: "/images/marketing/about/hero-desktop.jpg",
    width: 2444,
    height: 1024,
    sizes: "100vw",
    quality: 88,
  });

  const testimonials = [
    {
      quote: tHome("feedback.quote"),
      author: tShared("testimonials.author1"),
      role: tHome("feedback.role"),
    },
    {
      quote: tShared("testimonials.quote2"),
      author: tShared("testimonials.author2"),
      role: tHome("feedback.secondRole"),
    },
  ];

  const founderParagraphs = [
    t("founderP1"),
    t("founderP2"),
    t("founderP3"),
    t("founderP4"),
    t("founderP5"),
  ];

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      {/* 1. Hero */}
      <section className={styles.hero} aria-labelledby="about-hero-title">
        <picture className={styles.heroPicture}>
          <source
            media="(max-width: 639px)"
            srcSet={heroMobileSrcSet}
            sizes="100vw"
          />
          <source
            media="(min-width: 640px)"
            srcSet={heroDesktopSrcSet}
            sizes="100vw"
          />
          <img
            {...heroDesktopImgProps}
            alt={heroAlt}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className={styles.heroPhoto}
          />
        </picture>
        <div aria-hidden="true" className={styles.heroScrim} />
        <div className={styles.heroContent}>
          <div className={styles.heroCopy}>
            <h1 id="about-hero-title">{t("heroTitle")}</h1>
            <p>{t("heroSubtitle")}</p>
          </div>
          <Link href="/booking" className={styles.heroGlass}>
            <span className="primary-cta">{t("heroCta")}</span>
          </Link>
        </div>
      </section>

      {/* 2. Get to Know Us + Brand Showcase Card */}
      <section
        className={styles.introSection}
        aria-labelledby="about-intro-title"
      >
        <div aria-hidden="true" className={styles.introGlow} />
        <div className={styles.introInner}>
          <div className={styles.introGoldBox}>
            <svg
              aria-hidden="true"
              className={styles.introGoldBg}
              viewBox="0 0 1280 402"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d="M0 40.24C0 18.02 18.02 0 40.24 0H1239.76C1261.98 0 1280 18.02 1280 40.24V360.08C1280 382.95 1260.97 401.22 1238.11 400.29L38.6 351.35C17.03 350.47 0 332.73 0 311.14V40.24Z"
                fill="#DBB882"
              />
            </svg>
            <h2 id="about-intro-title">{t("introTitle")}</h2>
            <p>{t("introBody")}</p>
          </div>

          <div className={styles.introMediaWrap}>
            <svg aria-hidden="true" className={styles.introMediaClipDef}>
              <defs>
                <clipPath
                  id="about-intro-card-clip"
                  clipPathUnits="objectBoundingBox"
                >
                  <path d="M 0 0.045 Q 0 0 0.0189 0.0018 L 0.9811 0.0956 Q 1 0.0974 1 0.1424 L 1 0.955 Q 1 1 0.9811 1 L 0.0189 1 Q 0 1 0 0.955 Z" />
                </clipPath>
              </defs>
            </svg>
            <div className={styles.introMediaCard}>
              <Image
                src="/images/marketing/about/intro-photo.jpg"
                alt=""
                fill
                sizes="(max-width: 1060px) 100vw, 1060px"
                className={styles.introMediaPhoto}
              />
              <div aria-hidden="true" className={styles.introMediaScrim} />
              <div className={styles.introMediaOverlay}>
                <BrandMark
                  brand={tMeta("brand")}
                  className={styles.introBrand}
                />
                <p className={styles.introTagline}>{tHome("closing.title")}</p>
              </div>
            </div>
            <svg
              aria-hidden="true"
              className={styles.introMediaBorder}
              viewBox="0 0 1060 444"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d="M 1 20 Q 1 1 20 1.8 L 1040 42.4 Q 1059 43.2 1059 63.2 L 1059 423 Q 1059 443 1040 443 L 20 443 Q 1 443 1 423 Z"
                stroke="#DBB882"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* 3. Why Choose Us + Commitments Gold Band */}
      <HomeWhy />

      {/* 4. Founder's Message */}
      <section
        className={styles.founderSection}
        aria-labelledby="about-founder-title"
      >
        <div aria-hidden="true" className={styles.founderGlowPrimary} />
        <div aria-hidden="true" className={styles.founderGlowSecondary} />
        <div className={styles.founderInner}>
          <h2 id="about-founder-title">{t("founderTitle")}</h2>
          <div className={styles.founderGrid}>
            <div className={styles.founderPhotoFrame}>
              <Image
                src="/images/marketing/about/founder.jpg"
                alt={tMedia("founderOffice")}
                width={1678}
                height={937}
                loading="lazy"
                sizes="(max-width: 1024px) 100vw, 624px"
                className={styles.founderPhoto}
              />
            </div>
            <div className={styles.founderCopy}>
              {founderParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Client Testimonials */}
      <HomeTestimonials
        title={tHome("feedback.title")}
        preview={tHome("feedback.preview")}
        dir={localeDir}
        prevLabel={tShared("testimonialsPrev")}
        nextLabel={tShared("testimonialsNext")}
        items={testimonials}
      />

      {/* 6. Closing Luxury CTA Banner */}
      <HomeClosing
        brand={tMeta("brand")}
        title={tHome("closing.title")}
        action={tHome("closing.action")}
      />
    </main>
  );
}
