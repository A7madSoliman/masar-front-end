import Image from "next/image";
import { Mail, MapPin, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { ContactInquiryForm } from "@/features/marketing/components/contact-inquiry-form";
import { MarketingHero } from "@/features/marketing/components/marketing-hero";
import { MARKETING_MEDIA } from "@/features/marketing/data/media";

/**
 * Contact Us page view with validated inquiry preview and pre-launch channel details.
 */
export async function ContactPageView({ topic }: { topic?: string }) {
  const [t, tMedia] = await Promise.all([
    getTranslations("contact"),
    getTranslations("mediaAlt"),
  ]);

  const heroAsset = MARKETING_MEDIA.ctaLuxurySedan;
  const portraitAsset = MARKETING_MEDIA.clientPortrait;

  return (
    <main id="main-content" tabIndex={-1}>
      <MarketingHero
        asset={heroAsset}
        alt={tMedia(heroAsset.altKey)}
        title={t("heroTitle")}
        subtitle={t("heroSubtitle")}
      />

      <section id="inquiry-form" className="py-16 sm:py-20">
        <Container>
          <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <Card surface="light">
              <CardHeader className="space-y-3 text-start">
                <CardTitle className="masar-heading-lg">
                  {t("formTitle")}
                </CardTitle>
                <CardDescription className="masar-body">
                  {t("formSubtitle")}
                </CardDescription>
                {topic === "corporate" ? (
                  <Alert variant="info" surface="light">
                    <AlertDescription>{t("corporateHint")}</AlertDescription>
                  </Alert>
                ) : null}
              </CardHeader>

              <CardContent>
                <ContactInquiryForm
                  labels={{
                    nameLabel: t("fields.nameLabel"),
                    namePlaceholder: t("fields.namePlaceholder"),
                    emailLabel: t("fields.emailLabel"),
                    emailPlaceholder: t("fields.emailPlaceholder"),
                    phoneLabel: t("fields.phoneLabel"),
                    phoneHint: t("fields.phoneHint"),
                    phonePlaceholder: t("fields.phonePlaceholder"),
                    messageLabel: t("fields.messageLabel"),
                    messagePlaceholder: t("fields.messagePlaceholder"),
                    submit: t("submit"),
                    previewTitle: t("previewTitle"),
                    previewNotice: t("previewNotice"),
                    validation: {
                      nameRequired: t("validation.nameRequired"),
                      emailInvalid: t("validation.emailInvalid"),
                      phoneRequired: t("validation.phoneRequired"),
                      messageRequired: t("validation.messageRequired"),
                    },
                  }}
                />
              </CardContent>
            </Card>

            <div className="space-y-6">
              <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated shadow-[var(--shadow-gold-glow)]">
                <Image
                  src={portraitAsset.src}
                  alt={tMedia(portraitAsset.altKey)}
                  width={portraitAsset.width}
                  height={portraitAsset.height}
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="aspect-[4/3] w-full object-cover object-top"
                />
              </div>

              <Card surface="light" className="space-y-4 text-start">
                <Badge variant="brand" surface="light">
                  {t("channels.noticeBadge")}
                </Badge>
                <ul className="space-y-4">
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[#81603c]"
                    >
                      <Phone className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground-strong">
                        {t("channels.phoneLabel")}
                      </p>
                      <p className="text-sm text-foreground-muted">
                        {t("channels.phoneValue")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[#81603c]"
                    >
                      <Mail className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground-strong">
                        {t("channels.emailLabel")}
                      </p>
                      <p className="text-sm text-foreground-muted">
                        {t("channels.emailValue")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[#81603c]"
                    >
                      <MapPin className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground-strong">
                        {t("channels.addressLabel")}
                      </p>
                      <p className="text-sm text-foreground-muted">
                        {t("channels.addressValue")}
                      </p>
                    </div>
                  </li>
                </ul>
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </main>
  );
}
