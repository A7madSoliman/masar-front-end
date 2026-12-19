import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/lib/i18n/navigation";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/features/marketing/utils/format-booking-datetime";
import type { ConfirmedBooking } from "./checkout";
import { formatIllustrativeUsd } from "./format";
import type { PackageId } from "./handoff";
import { activeFields } from "./journey";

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
  }).format(date);
}

export function ConfirmationStep({
  labels: l,
  locale,
  confirmation,
  packageLabels,
  onNewBooking,
}: {
  labels: Labels;
  locale: AppLocale;
  confirmation: ConfirmedBooking;
  packageLabels?: Record<PackageId, string>;
  onNewBooking: () => void;
}) {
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="success">{l.simulationBadge}</Badge>
      </div>

      <Alert variant="info">
        <AlertTitle>{l.confirmationNoticeTitle}</AlertTitle>
        <AlertDescription>{l.confirmationNoticeBody}</AlertDescription>
      </Alert>

      <div className="space-y-3 rounded-xl border border-border-gold p-4">
        <p className="text-sm text-foreground-muted">{l.bookingReference}</p>
        <div className="flex flex-wrap items-center gap-3">
          <p
            dir="ltr"
            className="font-mono text-lg font-semibold tracking-wide text-foreground"
          >
            {confirmation.bookingReference}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void copyReference()}
          >
            {l.copyReference}
          </Button>
        </div>
        <p role="status" aria-live="polite" className="text-sm">
          {copyState === "copied"
            ? l.copiedReference
            : copyState === "failed"
              ? l.copyFailed
              : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-foreground-muted">{l.paymentStatus}</span>
        <Badge variant="success">{l.paid}</Badge>
        <span className="text-foreground-muted">
          {l.confirmedAt}{" "}
          <bdi className="text-foreground">
            {formatConfirmedAt(confirmation.confirmedAt, locale)}
          </bdi>
        </span>
      </div>

      <div>
        <h3 className="mb-3 font-semibold text-brand-primary">
          {l.confirmedSummary}
        </h3>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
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
            <dd className="font-semibold text-brand-primary wrap-anywhere">
              <bdi>{formatIllustrativeUsd(quote.amount, locale)}</bdi>{" "}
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
                <dt className="text-foreground-muted">{l.passengerPhone}</dt>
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

      <p className="text-sm text-foreground-muted">{l.nextStepNote}</p>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={onNewBooking}>
          {l.newBooking}
        </Button>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          {l.returnHome}
        </Link>
      </div>
    </div>
  );
}
