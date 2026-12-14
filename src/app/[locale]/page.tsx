import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Separator } from "@/components/ui/separator";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  return {
    alternates: getLocaleAlternates(locale, "/"),
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const t = await getTranslations("home");

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative overflow-hidden py-16 sm:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96"
        style={{ backgroundImage: "var(--gradient-brand-radial)" }}
      />

      <Container as="section" size="narrow" className="relative space-y-8">
        <div className="space-y-4 text-start">
          <Badge variant="brand" surface="dark">
            {t("corporateEyebrow")}
          </Badge>
          <h1 className="masar-display-xl text-brand-primary">
            {t("heroTitle")}
          </h1>
          <p className="masar-body-lg max-w-2xl text-foreground-muted">
            {t("heroSubtitle")}
          </p>
        </div>

        <Separator tone="gold" />

        <Card surface="elevated" padding="md">
          <CardHeader>
            <CardTitle>{t("packagesTitle")}</CardTitle>
            <CardDescription>{t("packagesSubtitle")}</CardDescription>
          </CardHeader>
        </Card>
      </Container>
    </main>
  );
}
