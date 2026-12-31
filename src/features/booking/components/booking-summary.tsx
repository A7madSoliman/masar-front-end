import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/lib/format-booking-datetime";
import { cn } from "@/lib/utils";
import { formatIllustrativeUsd, formatUsdFromCents } from "../model/format";
import type { PackageId } from "../model/handoff";
import {
  activeFields,
  type Step,
  type Trip,
  type VehicleQuote,
} from "../model/journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Partial<Record<PackageId, string>>;

/**
 * Shared trip and price summary used by the sticky desktop sidebar and the
 * collapsible mobile summary bar. Contact and passenger PII stay out of it.
 */
export function BookingSummary({
  labels,
  locale,
  trip,
  packageId,
  packageLabels,
  quote,
}: {
  labels: Labels;
  locale: AppLocale;
  trip: Trip;
  packageId?: PackageId;
  packageLabels?: PackageLabels;
  quote?: VehicleQuote;
}) {
  const fields = activeFields(trip);
  const selectedVehicleLabel = quote
    ? quote.modelName
      ? `${labels.classes[quote.classId]} — ${quote.modelName}`
      : labels.classes[quote.classId]
    : undefined;

  return (
    <dl aria-live="polite" className="grid gap-3 text-sm">
      {packageId && (
        <div className="min-w-0">
          <dt className="text-foreground-muted">{labels.packageSelected}</dt>
          <dd className="wrap-anywhere text-foreground">
            <bdi>{packageLabels?.[packageId] ?? packageId}</bdi>
          </dd>
        </div>
      )}
      {(["service", "timing", ...fields] as const).map((field) => (
        <div key={field} className="min-w-0">
          <dt className="text-foreground-muted">{labels[field]}</dt>
          <dd className="wrap-anywhere text-foreground">
            <bdi>
              {field === "service" || field === "timing"
                ? labels[trip[field]]
                : field === "date"
                  ? formatBookingDate(trip.date, locale) || "—"
                  : field === "time"
                    ? formatBookingTime(trip.time, locale) || "—"
                    : trip[field].trim() || "—"}
            </bdi>
          </dd>
        </div>
      ))}
      {selectedVehicleLabel && (
        <div className="min-w-0">
          <dt className="text-foreground-muted">{labels.selectedVehicle}</dt>
          <dd className="wrap-anywhere text-foreground">
            <bdi>{selectedVehicleLabel}</bdi>
          </dd>
        </div>
      )}
      {quote && (
        <div className="min-w-0 border-t border-border pt-3">
          <dt className="text-foreground-muted">{labels.quotedAmount}</dt>
          <dd className="wrap-anywhere font-semibold text-brand-primary">
            <bdi>
              {quote.fareCents !== undefined
                ? formatUsdFromCents(quote.fareCents, locale, quote.currency)
                : formatIllustrativeUsd(quote.amount, locale, quote.currency)}
            </bdi>{" "}
            <span className="text-xs font-normal text-foreground-muted">
              {quote.pricingKind === "fixedPackage"
                ? labels.fixedPackageFare
                : labels.customFare}
            </span>
          </dd>
        </div>
      )}
    </dl>
  );
}

/**
 * Compact collapsible summary shown above the active step on small screens.
 */
export function MobileSummaryBar({
  labels,
  locale,
  step,
  trip,
  packageId,
  packageLabels,
  quote,
}: {
  labels: Labels;
  locale: AppLocale;
  step: Step;
  trip: Trip;
  packageId?: PackageId;
  packageLabels?: PackageLabels;
  quote?: VehicleQuote;
}) {
  const [open, setOpen] = useState(false);
  const price = quote
    ? quote.fareCents !== undefined
      ? formatUsdFromCents(quote.fareCents, locale, quote.currency)
      : formatIllustrativeUsd(quote.amount, locale, quote.currency)
    : labels.pricePending;

  return (
    <section
      aria-label={labels.summary}
      className="overflow-hidden rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated lg:hidden"
      data-booking-mobile-summary
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? "booking-mobile-summary-panel" : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-start"
        data-booking-summary-toggle
      >
        <span className="min-w-0">
          <span className="block text-xs font-medium text-foreground-muted">
            {labels.summary}
          </span>
          <span className="block text-sm font-semibold text-foreground-strong">
            {labels[step]}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-sm">
          <span
            className={cn(
              "font-semibold",
              quote ? "text-brand-primary" : "text-foreground-muted",
            )}
          >
            <bdi>{price}</bdi>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 text-foreground-muted transition-transform duration-[var(--duration-fast)]",
              open && "rotate-180",
            )}
          />
        </span>
      </button>
      {open && (
        <div
          id="booking-mobile-summary-panel"
          className="border-t border-border p-4"
        >
          <BookingSummary
            labels={labels}
            locale={locale}
            trip={trip}
            packageId={packageId}
            packageLabels={packageLabels}
            quote={quote}
          />
        </div>
      )}
    </section>
  );
}
