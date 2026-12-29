import Image, { getImageProps } from "next/image";
import { getTranslations } from "next-intl/server";
import { ContactInquiryForm } from "@/features/marketing/contact/contact-inquiry-form";
import type { InquiryTopicApi } from "@/lib/api/inquiries";
import type { AppLocale } from "@/lib/i18n/routing";
import styles from "./contact-page.module.css";

/**
 * Multilingual Contact Us page with Figma-faithful hero, live inquiry form
 * connected to `POST /api/v1/inquiries`, and pre-launch channel details.
 */
export async function ContactPageView({
  locale,
  topic = "general",
}: {
  locale: AppLocale;
  topic?: InquiryTopicApi;
}) {
  const t = await getTranslations("contact");
  const hero = {
    alt: "",
    fill: true,
    sizes: "100vw",
    loading: "eager",
    fetchPriority: "high",
  } as const;
  const { props: desktop } = getImageProps({
    ...hero,
    src: "/images/marketing/contact/hero-desktop.webp",
  });
  const { props: mobile } = getImageProps({
    ...hero,
    src: "/images/marketing/contact/hero-mobile.webp",
  });

  const channels = [
    {
      key: "phone",
      icon: "/images/marketing/contact/icon-phone.svg",
      label: t("channels.phoneLabel"),
      value: t("channels.phoneValue"),
    },
    {
      key: "email",
      icon: "/images/marketing/contact/icon-mail.svg",
      label: t("channels.emailLabel"),
      value: t("channels.emailValue"),
    },
    {
      key: "address",
      icon: "/images/marketing/contact/icon-map-pin.svg",
      label: t("channels.addressLabel"),
      value: t("channels.addressValue"),
    },
  ] as const;

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <section className={styles.hero} aria-labelledby="contact-hero-title">
        <div className={styles.heroMedia} aria-hidden="true">
          <picture>
            <source
              media="(max-width: 767px)"
              srcSet={mobile.srcSet}
              sizes={mobile.sizes}
            />
            <img {...desktop} alt="" className={styles.heroImage} />
          </picture>
          <div className={styles.heroOverlay} />
        </div>

        <div className={styles.heroContent}>
          <h1 id="contact-hero-title" className={styles.heroTitle}>
            {t("heroTitle")}
          </h1>
          <p className={styles.heroSubtitle}>{t("heroSubtitle")}</p>
          <div className={styles.heroCtaHalo}>
            <a href="#inquiry-form" className={`primary-cta ${styles.heroCta}`}>
              {t("heroCta")}
            </a>
          </div>
        </div>
      </section>

      <section
        id="inquiry-form"
        className={styles.section}
        aria-labelledby="contact-form-title"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/marketing/contact/glow-right.svg"
          alt=""
          aria-hidden="true"
          className={styles.glowRight}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/marketing/contact/glow-left.svg"
          alt=""
          aria-hidden="true"
          className={styles.glowLeft}
        />

        <div className={styles.container}>
          <div className={styles.grid}>
            <div className={styles.formColumn}>
              <div className={styles.formCard}>
                <header className={styles.formHeader}>
                  <h2 id="contact-form-title" className={styles.formTitle}>
                    {t("formTitle")}
                  </h2>
                  <p className={styles.formSubtitle}>{t("formSubtitle")}</p>
                  {topic === "corporate" ? (
                    <div role="status" className={styles.topicBanner}>
                      {t("corporateHint")}
                    </div>
                  ) : null}
                </header>

                <ContactInquiryForm
                  locale={locale}
                  topic={topic}
                  labels={{
                    nameLabel: t("fields.nameLabel"),
                    namePlaceholder: t("fields.namePlaceholder"),
                    emailLabel: t("fields.emailLabel"),
                    emailPlaceholder: t("fields.emailPlaceholder"),
                    countryCode: t("fields.countryCode"),
                    phoneLabel: t("fields.phoneLabel"),
                    phoneHint: t("fields.phoneHint"),
                    phonePlaceholder: t("fields.phonePlaceholder"),
                    messageLabel: t("fields.messageLabel"),
                    messagePlaceholder: t("fields.messagePlaceholder"),
                    submit: t("submit"),
                    submitting: t("submitting"),
                    requiresJavaScript: t("requiresJavaScript"),
                    validation: {
                      nameRequired: t("validation.nameRequired"),
                      nameTooShort: t("validation.nameTooShort"),
                      nameTooLong: t("validation.nameTooLong"),
                      nameInvalidChars: t("validation.nameInvalidChars"),
                      emailInvalid: t("validation.emailInvalid"),
                      phoneRequired: t("validation.phoneRequired"),
                      phoneInvalid: t("validation.phoneInvalid"),
                      phoneInvalidForCountry: t(
                        "validation.phoneInvalidForCountry",
                      ),
                      messageRequired: t("validation.messageRequired"),
                      messageTooLong: t("validation.messageTooLong"),
                      messageInvalid: t("validation.messageInvalid"),
                    },
                    confirmation: {
                      title: t("confirmation.title"),
                      description: t("confirmation.description"),
                      referenceLabel: t("confirmation.referenceLabel"),
                      sendAnother: t("confirmation.sendAnother"),
                      returnHome: t("confirmation.returnHome"),
                    },
                    errors: {
                      rateLimited: t("errors.rateLimited"),
                      serviceUnavailable: t("errors.serviceUnavailable"),
                      networkError: t("errors.networkError"),
                      generic: t("errors.generic"),
                    },
                  }}
                />
              </div>
            </div>

            <div className={styles.visualColumn}>
              <div className={styles.portraitStage}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/marketing/contact/portrait-circle.svg"
                  alt=""
                  aria-hidden="true"
                  className={styles.portraitCircle}
                />
                <Image
                  src="/images/marketing/contact/portrait.webp"
                  alt=""
                  width={1000}
                  height={866}
                  loading="lazy"
                  sizes="(max-width: 1023px) 90vw, 540px"
                  className={styles.portraitImage}
                />
              </div>

              <div className={styles.channelsCard}>
                <span className={styles.channelsBadge}>
                  {t("channels.noticeBadge")}
                </span>
                <ul className={styles.channelsList}>
                  {channels.map((channel) => (
                    <li key={channel.key} className={styles.channelItem}>
                      <span className={styles.channelIcon} aria-hidden="true">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={channel.icon} alt="" width={22} height={22} />
                      </span>
                      <div className={styles.channelText}>
                        <p className={styles.channelLabel}>{channel.label}</p>
                        <p className={styles.channelValue}>{channel.value}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
