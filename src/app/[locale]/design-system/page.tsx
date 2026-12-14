import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ArrowRight, Mail, ShieldCheck } from "lucide-react";
import { InteractivePreview } from "@/app/[locale]/design-system/_components/interactive-preview";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Container } from "@/components/ui/container";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { routing } from "@/lib/i18n/routing";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  if (process.env.NODE_ENV !== "development") {
    return {};
  }

  return {
    title: "Design System Specimen",
    robots: {
      index: false,
      follow: false,
    },
  };
}

const SWATCHES = [
  { name: "Brand Primary", token: "#DBB882", className: "bg-brand-primary" },
  {
    name: "Brand Secondary",
    token: "#C39754",
    className: "bg-brand-secondary",
  },
  { name: "Brand Hover", token: "#AF804C", className: "bg-brand-hover" },
  {
    name: "Canvas Obsidian",
    token: "#000000",
    className: "bg-canvas border border-border",
  },
  {
    name: "Surface Elevated",
    token: "#13100D",
    className: "bg-surface-elevated border border-border-gold",
  },
  {
    name: "Surface Light",
    token: "#FFFFFF",
    className: "bg-surface-light border border-border",
  },
  {
    name: "Surface Ivory",
    token: "#FFF8EA",
    className: "bg-surface-ivory border border-brand-secondary/35",
  },
  {
    name: "Field Surface",
    token: "#F4F6FA",
    className: "bg-surface-field border border-border",
  },
];

export default async function DesignSystemSpecimenPage({
  params,
}: PageProps<"/[locale]/design-system">) {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const lightEmailProps = getFieldA11yProps("specimen-light-email", {
    hint: "Field surface #F4F6FA on #FFFFFF card.",
  });
  const lightErrorProps = getFieldA11yProps("specimen-light-error", {
    error: "Invalid pickup location.",
  });

  return (
    <main id="main-content" tabIndex={-1} className="py-12 sm:py-16">
      <Container className="space-y-12">
        <header className="space-y-3 text-start">
          <Badge variant="brand" surface="dark">
            Development-only verification surface
          </Badge>
          <h1 className="masar-display-lg text-brand-primary">
            MASAR Design Foundation
          </h1>
          <p className="masar-body-lg max-w-3xl text-foreground-muted">
            Tokens, typography, dual-surface cards, directional iconography and
            accessible primitives verified across Arabic RTL, English and
            French.
          </p>
        </header>

        <Separator tone="gold" />

        <section className="space-y-4">
          <h2 className="masar-heading-md text-foreground-strong">
            Color &amp; Surface Tokens
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
            {SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="space-y-2 rounded-[var(--radius-sm)] border border-border bg-surface p-3"
              >
                <div
                  className={`h-12 w-full rounded-[var(--radius-xs)] ${swatch.className}`}
                />
                <p className="text-xs font-semibold text-foreground-strong">
                  {swatch.name}
                </p>
                <p
                  dir="ltr"
                  className="font-mono text-xs text-foreground-muted text-start"
                >
                  {swatch.token}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="masar-heading-md text-foreground-strong">
            Typography Scale
          </h2>
          <Card surface="dark" className="space-y-4">
            <p className="masar-display-xl text-brand-gradient">
              Display XL — 64px Luxury Mobility
            </p>
            <p className="masar-display-lg text-foreground-strong">
              Display LG — 56px Executive Chauffeur
            </p>
            <p className="masar-heading-lg text-foreground-strong">
              Heading LG — 36px Section Title
            </p>
            <p className="masar-heading-md text-foreground-strong">
              Heading MD — 28px Card Header
            </p>
            <p className="masar-body-lg text-foreground">
              Body LG — 18px editorial narrative with comfortable Arabic and
              Latin line height.
            </p>
            <p className="masar-body text-foreground-muted">
              Body — 16px primary body copy and form input baseline.
            </p>
            <p className="masar-label text-brand-primary">
              Label — 14px control metadata
            </p>
          </Card>
        </section>

        <section className="space-y-4">
          <h2 className="masar-heading-md text-foreground-strong">
            Buttons &amp; Directional Icons
          </h2>
          <Card surface="elevated" className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">
                <span>Primary CTA</span>
                <DirectionalIcon icon={ArrowRight} className="size-4" />
              </Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Inline Link</Button>
              <Button variant="primary" size="sm" shape="rounded">
                Compact Rounded
              </Button>
              <Button variant="primary" disabled>
                Disabled
              </Button>
              <Button variant="secondary" loading loadingLabel="Saving...">
                Saving
              </Button>
            </div>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card surface="light">
            <CardHeader>
              <CardTitle>Light Surface Form Primitives</CardTitle>
              <CardDescription>
                Auth and booking modal card surface (#FFFFFF) with #F4F6FA
                inputs and WCAG AA contrast.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                id="specimen-light-email"
                label="Business Email"
                hint="Field surface #F4F6FA on #FFFFFF card."
                required
                surface="light"
              >
                <Input
                  {...lightEmailProps}
                  type="email"
                  surface="light"
                  shape="pill"
                  startAdornment={<Mail className="size-4" />}
                  placeholder="name@company.com"
                />
              </FormField>

              <FormField
                id="specimen-light-error"
                label="Pickup Location"
                error="Invalid pickup location."
                surface="light"
              >
                <Input
                  {...lightErrorProps}
                  surface="light"
                  error
                  defaultValue="Unknown terminal"
                />
              </FormField>

              <FormField
                id="specimen-light-notes"
                label="Chauffeur Notes"
                surface="light"
              >
                <Textarea
                  id="specimen-light-notes"
                  surface="light"
                  placeholder="Optional flight number or arrival instructions"
                />
              </FormField>

              <Checkbox
                id="specimen-light-disabled"
                label="Disabled preference"
                disabled
              />
            </CardContent>
          </Card>

          <Card surface="ivory">
            <CardHeader>
              <CardTitle>Corporate Ivory Surface &amp; Feedback</CardTitle>
              <CardDescription>
                Warm ivory surface (#FFF8EA) with semantic status badges, alerts
                and loading skeleton.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant="brand"
                  surface="light"
                  icon={<ShieldCheck className="size-3.5" />}
                >
                  Executive
                </Badge>
                <Badge variant="success" surface="light">
                  Completed
                </Badge>
                <Badge variant="info" surface="light">
                  Booked
                </Badge>
                <Badge variant="warning" surface="light">
                  Pending
                </Badge>
                <Badge variant="danger" surface="light">
                  Rejected
                </Badge>
              </div>

              <Alert variant="info" surface="light">
                <AlertTitle>Flight tracking active</AlertTitle>
                <AlertDescription>
                  Chauffeur arrival adjusts automatically with live flight data.
                </AlertDescription>
              </Alert>

              <Alert variant="danger" surface="light">
                <AlertTitle>Action required</AlertTitle>
                <AlertDescription>
                  Verify passenger phone number before dispatching.
                </AlertDescription>
              </Alert>

              <div className="space-y-2 pt-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <h2 className="masar-heading-md text-foreground-strong">
            Interactive State Harness
          </h2>
          <Card surface="dark">
            <InteractivePreview />
          </Card>
        </section>
      </Container>
    </main>
  );
}
