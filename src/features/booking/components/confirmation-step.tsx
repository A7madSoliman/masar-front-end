import { useState } from "react";
import { BadgeCheck, Copy } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useOptionalAuthSession } from "@/features/auth";
import { Link } from "@/lib/i18n/navigation";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/lib/format-booking-datetime";
import type { ConfirmedBooking } from "../model/checkout";
import { formatIllustrativeUsd, formatUsdFromCents } from "../model/format";
import type { PackageId } from "../model/handoff";
import { activeFields } from "../model/journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];

const INTL_LOCALE_BY_APP_LOCALE: Record<AppLocale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-US-u-nu-latn",
  fr: "fr-FR-u-nu-latn",
};

function formatConfirmedAt(iso: string, locale: AppLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  }).format(date);
}

export function ConfirmationStep({
  labels: l,
  locale,
  confirmation,
  packageLabels,
  isAuthenticated,
  onNewBooking,
}: {
  labels: Labels;
  locale: AppLocale;
  confirmation: ConfirmedBooking;
  packageLabels?: Partial<Record<PackageId, string>>;
  isAuthenticated?: boolean;
  onNewBooking: () => void;
}) {
  const session = useOptionalAuthSession();
  const signedIn = isAuthenticated ?? session?.status === "authenticated";
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const { trip, passenger, quote } = confirmation;
  const fields = activeFields(trip);
  const selectedVehicleLabel = quote.modelName
    ? `${l.classes[quote.classId]} — ${quote.modelName}`
    : l.classes[quote.classId];
  const packageLabel = confirmation.packageId
    ? (packageLabels?.[confirmation.packageId] ?? confirmation.packageId)
    : undefined;
  const formattedTotal =
    confirmation.fareCents !== undefined
      ? formatUsdFromCents(confirmation.fareCents, locale, quote.currency)
      : quote.fareCents !== undefined
        ? formatUsdFromCents(quote.fareCents, locale, quote.currency)
        : formatIllustrativeUsd(quote.amount, locale, quote.currency);
  const cardLast4 = confirmation.cardLast4?.trim() ?? "";
  const cardSummary = /^\d{4}$/.test(cardLast4)
    ? `${(confirmation.cardBrand ?? "Card").toUpperCase()} •••• ${cardLast4}`
    : null;

  async function copyReference() {
    if (!navigator.clipboard?.writeText) {
      setCopyState("failed");
      return;
    }
    try {
      await navigator.clipboard.writeText(confirmation.bookingReference);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div
        data-booking-receipt
        className="relative overflow-hidden rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated p-5 shadow-[var(--shadow-gold-glow)] sm:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 [background-image:var(--gradient-brand-metallic)]"
        />
        <div className="space-y-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <Badge
              variant="success"
              icon={<BadgeCheck aria-hidden="true" className="size-3.5" />}
            >
              {l.simulationBadge}
            </Badge>
          </div>

          <Alert variant="info" className="text-start">
            <AlertTitle>{l.confirmationNoticeTitle}</AlertTitle>
            <AlertDescription>{l.confirmationNoticeBody}</AlertDescription>
          </Alert>

          <div className="space-y-3 rounded-[var(--radius-md)] border border-border-gold bg-canvas/60 p-4 text-center sm:p-6">
            <p className="text-sm text-foreground-muted">
              {l.bookingReference}
            </p>
            <p
              dir="ltr"
              className="break-all font-mono text-2xl font-semibold tracking-wide text-brand-primary sm:text-3xl"
            >
              {confirmation.bookingReference}
            </p>
            {confirmation.receiptReference && (
              <p className="text-sm text-foreground-muted">
                {l.receiptReference}:{" "}
                <span
                  dir="ltr"
                  data-receipt-reference
                  className="font-mono font-medium text-foreground-strong"
                >
                  {confirmation.receiptReference}
                </span>
              </p>
            )}
            <div className="flex justify-center">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copyReference()}
              >
                <Copy aria-hidden="true" className="size-4" />
                {l.copyReference}
              </Button>
            </div>
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              data-confirmation-status
              className="min-h-5 text-sm text-foreground-muted"
            >
              {copyState === "copied"
                ? l.copiedReference
                : copyState === "failed"
                  ? l.copyFailed
                  : ""}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
            <span className="text-foreground-muted">{l.paymentStatus}</span>
            <Badge variant="success">{l.paid}</Badge>
            {cardSummary && (
              <span dir="ltr" className="font-mono text-foreground-muted">
                {cardSummary}
              </span>
            )}
            <span className="text-foreground-muted">
              {l.confirmedAt}{" "}
              <bdi className="text-foreground">
                {formatConfirmedAt(confirmation.confirmedAt, locale)}
              </bdi>
            </span>
          </div>

          <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4 sm:p-5">
            <h3 className="masar-heading-sm mb-4 text-brand-primary">
              {l.confirmedSummary}
            </h3>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {confirmation.scope === "corporate" &&
                confirmation.organizationName && (
                  <div className="min-w-0">
                    <dt className="text-foreground-muted">
                      {l.organizationLabel}
                    </dt>
                    <dd className="wrap-anywhere">
                      <bdi>{confirmation.organizationName}</bdi>
                    </dd>
                  </div>
                )}
              {packageLabel && (
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{l.packageSelected}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{packageLabel}</bdi>
                  </dd>
                </div>
              )}
              {(["service", "timing", ...fields] as const).map((field) => (
                <div key={field} className="min-w-0">
                  <dt className="text-foreground-muted">{l[field]}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>
                      {field === "service" || field === "timing"
                        ? l[trip[field]]
                        : field === "date"
                          ? formatBookingDate(trip[field], locale)
                          : field === "time"
                            ? formatBookingTime(trip[field], locale)
                            : trip[field].trim() || "—"}
                    </bdi>
                  </dd>
                </div>
              ))}
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.selectedVehicle}</dt>
                <dd className="wrap-anywhere">
                  <bdi>{selectedVehicleLabel}</bdi>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.quotedAmount}</dt>
                <dd className="wrap-anywhere font-semibold text-brand-primary">
                  <bdi>{formattedTotal}</bdi>{" "}
                  <span className="text-xs font-normal text-foreground-muted">
                    (
                    {quote.pricingKind === "fixedPackage"
                      ? l.fixedPackageFare
                      : l.customFare}
                    )
                  </span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.details}</dt>
                <dd>{passenger.other ? l.other : l.self}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.name}</dt>
                <dd className="wrap-anywhere">
                  <bdi>{passenger.name}</bdi>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.phone}</dt>
                <dd className="wrap-anywhere">
                  <bdi>{passenger.phone}</bdi>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.email}</dt>
                <dd className="wrap-anywhere">
                  <bdi>{passenger.email}</bdi>
                </dd>
              </div>
              {passenger.other && (
                <>
                  <div className="min-w-0">
                    <dt className="text-foreground-muted">{l.passengerName}</dt>
                    <dd className="wrap-anywhere">
                      <bdi>{passenger.passengerName}</bdi>
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-foreground-muted">
                      {l.passengerPhone}
                    </dt>
                    <dd className="wrap-anywhere">
                      <bdi>{passenger.passengerPhone}</bdi>
                    </dd>
                  </div>
                </>
              )}
              {passenger.airport && (
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{l.airport}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{passenger.flight.trim() || "—"}</bdi>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <p className="text-center text-sm text-foreground-muted">
            {l.nextStepNote}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button type="button" size="lg" onClick={onNewBooking}>
              {l.newBooking}
            </Button>
            {signedIn && (
              <Link
                href={
                  confirmation.scope === "corporate"
                    ? "/dashboard/trips"
                    : "/account/bookings"
                }
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                )}
              >
                {confirmation.scope === "corporate"
                  ? l.viewCorporateTrips
                  : l.viewAccountBookings}
              </Link>
            )}
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              {l.returnHome}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
