import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { BookingJourney } from "@/features/booking/components/booking-journey";
import { fetchBookingFleetCapacityServer } from "@/lib/api/booking.server";
import { resolveLocalizedPackageName } from "@/lib/api/packages";
import { fetchPublicPackagesServer } from "@/lib/api/packages.server";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/booking">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "deferred.booking" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocaleAlternates(locale, "/booking"),
  };
}

export default async function BookingPage({
  params,
}: PageProps<"/[locale]/booking">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const [{ auth, deferred, home }, catalog, fleetCapacity] = await Promise.all([
    getMessages({ locale }),
    fetchPublicPackagesServer(),
    fetchBookingFleetCapacityServer(),
  ]);
  const packageLabels: Record<string, string> = {
    pyramids: home.packages.pyramids,
    coast: home.packages.coast,
    settlement: home.packages.settlement,
    alexandria: home.packages.alexandria,
    october: home.packages.october,
    ramses: home.packages.ramses,
  };
  if (catalog) {
    for (const pkg of catalog.packages) {
      packageLabels[pkg.slug] = resolveLocalizedPackageName(
        pkg,
        locale,
        packageLabels,
      );
    }
  }
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="surface-dark bg-canvas pb-16 pt-8 sm:pb-24 sm:pt-12"
    >
      <Container>
        <div className="space-y-8">
          <header className="relative overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface p-5 sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{ backgroundImage: "var(--gradient-brand-radial)" }}
            />
            <div className="relative space-y-4">
              <div className="flex">
                <Badge
                  variant="brand"
                  icon={<ShieldCheck aria-hidden="true" className="size-3.5" />}
                >
                  {deferred.booking.badge}
                </Badge>
              </div>
              <h1 className="masar-heading-lg text-foreground-strong">
                {deferred.booking.title}
              </h1>
              <p className="masar-body-lg max-w-2xl text-foreground-muted">
                {deferred.booking.description}
              </p>
            </div>
          </header>

          <BookingJourney
            authLabels={auth}
            locale={locale}
            labels={deferred.booking.journey}
            packageLabels={packageLabels}
            fleetCapacity={fleetCapacity}
          />
        </div>
      </Container>
    </main>
  );
}
