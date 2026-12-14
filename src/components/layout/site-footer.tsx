import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/layout/brand-mark";
import {
  FOOTER_COMPANY_ITEMS,
  FOOTER_DESTINATION_KEYS,
} from "@/components/layout/nav-config";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Shared 4-column MASAR footer with brand summary, localized links and legal bar.
 */
export async function SiteFooter() {
  const [tMeta, tNav, tFooter] = await Promise.all([
    getTranslations("metadata"),
    getTranslations("nav"),
    getTranslations("footer"),
  ]);

  return (
    <footer className="border-t border-border bg-canvas pt-14 pb-8 text-foreground">
      <Container className="space-y-10">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-5 text-start">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-xs)]"
            >
              <BrandMark brand={tMeta("brand")} />
            </Link>
            <p className="masar-body max-w-xs text-sm text-foreground-muted">
              {tFooter("tagline")}
            </p>
            <div>
              <Link
                href="/booking"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "md" }),
                )}
              >
                {tNav("bookNow")}
              </Link>
            </div>
          </div>

          <div className="space-y-4 text-start">
            <h2 className="masar-heading-sm text-foreground-strong">
              {tFooter("companyHeading")}
            </h2>
            <ul className="space-y-2.5">
              {FOOTER_COMPANY_ITEMS.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-9 items-center text-sm text-foreground-muted transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
                  >
                    {tNav(`items.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 text-start">
            <h2 className="masar-heading-sm text-foreground-strong">
              {tFooter("destinationsHeading")}
            </h2>
            <ul className="space-y-2.5">
              {FOOTER_DESTINATION_KEYS.map((destKey) => (
                <li key={destKey}>
                  <Link
                    href="/services#destinations"
                    className="inline-flex min-h-9 items-center text-sm text-foreground-muted transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
                  >
                    {tFooter(`destinations.${destKey}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 text-start">
            <h2 className="masar-heading-sm text-foreground-strong">
              {tFooter("servicesHeading")}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/services#point-to-point"
                  className="inline-flex min-h-9 items-center text-sm text-foreground-muted transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
                >
                  {tFooter("services.transfers")}
                </Link>
              </li>
              <li>
                <Link
                  href="/services#hourly"
                  className="inline-flex min-h-9 items-center text-sm text-foreground-muted transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
                >
                  {tFooter("services.hourly")}
                </Link>
              </li>
              <li>
                <Link
                  href="/corporate"
                  className="inline-flex min-h-9 items-center text-sm text-foreground-muted transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
                >
                  {tFooter("services.corporate")}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <Separator tone="gold" />

        <div className="flex flex-col gap-4 text-sm text-foreground-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{tFooter("copyright")}</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/terms"
              className="inline-flex min-h-9 items-center transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
            >
              {tFooter("terms")}
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-9 items-center transition-colors duration-[var(--duration-fast)] hover:text-brand-primary"
            >
              {tFooter("privacy")}
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
