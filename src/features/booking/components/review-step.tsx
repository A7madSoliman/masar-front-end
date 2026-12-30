import { ArrowRight, CarFront, Route, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/lib/format-booking-datetime";
import { mapBookingErrorCode } from "../model/booking-api-adapter";
import { formatIllustrativeUsd, formatUsdFromCents } from "../model/format";
import type { PackageId } from "../model/handoff";
import type { Details } from "../model/identity";
import {
  activeFields,
  type RevalidationState,
  type Trip,
  type VehicleQuote,
} from "../model/journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Partial<Record<PackageId, string>>;

function ReviewSection({
  title,
  icon: Icon,
  editLabel,
  editAriaLabel,
  onEdit,
  disabled,
  children,
}: {
  title: string;
  icon: typeof Route;
  editLabel: string;
  editAriaLabel: string;
  onEdit: () => void;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="masar-heading-sm flex items-center gap-2 text-foreground-strong">
          <Icon aria-hidden="true" className="size-4 text-brand-primary" />
          <span>{title}</span>
        </h3>
        <Button
          type="button"
          variant="link"
          size="sm"
          disabled={disabled}
          aria-label={editAriaLabel}
          onClick={onEdit}
        >
          {editLabel}
        </Button>
      </div>
      {children}
    </section>
  );
}

export function ReviewStep({
  labels: l,
  locale,
  revalidation,
  holdCreating,
  trip,
  packageId,
  packageLabels,
  quote,
  details,
  onRetry,
  onAcceptPriceChange,
  onCreateHold,
  onEditTrip,
  onChangeVehicle,
  onEditDetails,
  onBack,
}: {
  labels: Labels;
  locale: AppLocale;
  revalidation: RevalidationState;
  holdCreating: boolean;
  trip: Trip;
  packageId?: PackageId;
  packageLabels?: PackageLabels;
  quote?: VehicleQuote;
  details?: Details;
  onRetry: () => void;
  onAcceptPriceChange: (accepted: boolean) => void;
  onCreateHold: () => void;
  onEditTrip: () => void;
  onChangeVehicle: () => void;
  onEditDetails: () => void;
  onBack: () => void;
}) {
  const fields = activeFields(trip);
  const packageLabel = packageId
    ? (packageLabels?.[packageId] ?? packageId)
    : undefined;
  const selectedVehicleLabel = quote
    ? quote.modelName
      ? `${l.classes[quote.classId]} — ${quote.modelName}`
      : l.classes[quote.classId]
    : undefined;
  const tripValue = (field: (typeof fields)[number]) => {
    if (field === "date") return formatBookingDate(trip.date, locale);
    if (field === "time") return formatBookingTime(trip.time, locale);
    return trip[field].trim() || "—";
  };

  let statusContent: React.ReactNode;

  if (revalidation.status === "idle" || revalidation.status === "loading") {
    statusContent = (
      <div className="space-y-4">
        <Alert variant="info">
          <AlertTitle>{l.revalidatingTitle}</AlertTitle>
          <AlertDescription>{l.revalidatingBody}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {l.back}
          </Button>
          <Button
            type="button"
            disabled
            loading
            loadingLabel={l.revalidatingCta}
          >
            {l.revalidatingCta}
          </Button>
        </div>
      </div>
    );
  } else if (revalidation.status === "unavailable") {
    statusContent = (
      <div className="space-y-4">
        <Alert variant="warning">
          <AlertTitle>{l.unavailableTitle}</AlertTitle>
          <AlertDescription>{l.unavailableBody}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {l.back}
          </Button>
          <Button type="button" onClick={onChangeVehicle}>
            {l.changeVehicle}
          </Button>
        </div>
      </div>
    );
  } else if (revalidation.status === "error") {
    const fieldErrorEntries = revalidation.fieldErrors
      ? Object.entries(revalidation.fieldErrors).filter(
          ([, messages]) => messages && messages.length > 0,
        )
      : [];
    const hasScheduleError = revalidation.errorCode === "SCHEDULED_AT_IN_PAST";
    const hasContactFieldError = fieldErrorEntries.some(([key]) =>
      [
        "contactName",
        "contactEmail",
        "contactPhone",
        "passengerName",
        "passengerPhone",
        "flightNumber",
      ].includes(key),
    );
    statusContent = (
      <div className="space-y-4">
        <Alert variant="danger">
          <AlertTitle>{l.reviewErrorTitle}</AlertTitle>
          <AlertDescription>
            {revalidation.errorCode
              ? mapBookingErrorCode(revalidation.errorCode, l)
              : l.reviewErrorBody}
          </AlertDescription>
          {fieldErrorEntries.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
              {fieldErrorEntries.map(([field, messages]) => (
                <li key={field}>
                  <span className="font-medium">{field}:</span>{" "}
                  {messages?.join(", ")}
                </li>
              ))}
            </ul>
          )}
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {l.back}
          </Button>
          {hasScheduleError && (
            <Button type="button" onClick={onEditTrip}>
              {l.editTrip}
            </Button>
          )}
          {hasContactFieldError && (
            <Button type="button" onClick={onEditDetails}>
              {`${l.edit} ${l.details}`}
            </Button>
          )}
          <Button type="button" onClick={onRetry}>
            {l.retry}
          </Button>
        </div>
      </div>
    );
  } else if (revalidation.status === "priceChanged") {
    const increased =
      revalidation.updatedQuote.amount > revalidation.previousQuote.amount;
    statusContent = (
      <div className="space-y-4">
        <Alert variant={increased ? "warning" : "info"}>
          <AlertTitle>
            {increased ? l.priceIncreasedTitle : l.priceDecreasedTitle}
          </AlertTitle>
          <AlertDescription>
            {increased ? l.priceIncreasedBody : l.priceDecreasedBody}
          </AlertDescription>
        </Alert>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
          <dl className="rounded-[var(--radius-sm)] border border-border bg-surface p-3 text-sm">
            <dt className="text-foreground-muted">{l.previousTotal}</dt>
            <dd className="mt-1 text-base text-foreground-muted">
              <bdi>
                {revalidation.previousQuote.fareCents !== undefined
                  ? formatUsdFromCents(
                      revalidation.previousQuote.fareCents,
                      locale,
                      revalidation.previousQuote.currency,
                    )
                  : formatIllustrativeUsd(
                      revalidation.previousQuote.amount,
                      locale,
                      revalidation.previousQuote.currency,
                    )}
              </bdi>
            </dd>
          </dl>
          <DirectionalIcon
            icon={ArrowRight}
            className="mx-auto hidden size-4 text-foreground-muted sm:block"
          />
          <dl
            className={cn(
              "rounded-[var(--radius-sm)] border p-3 text-sm",
              increased
                ? "border-brand-primary/50 bg-brand-primary/10"
                : "border-success-dark-border bg-success-dark-bg",
            )}
          >
            <dt
              className={cn(
                increased ? "text-brand-primary" : "text-success-dark-fg",
              )}
            >
              {l.updatedTotal}
            </dt>
            <dd
              className={cn(
                "mt-1 text-lg font-semibold",
                increased ? "text-brand-primary" : "text-success-dark-fg",
              )}
            >
              <bdi>
                {revalidation.updatedQuote.fareCents !== undefined
                  ? formatUsdFromCents(
                      revalidation.updatedQuote.fareCents,
                      locale,
                      revalidation.updatedQuote.currency,
                    )
                  : formatIllustrativeUsd(
                      revalidation.updatedQuote.amount,
                      locale,
                      revalidation.updatedQuote.currency,
                    )}
              </bdi>
            </dd>
          </dl>
        </div>
        {increased && (
          <Checkbox
            id="accept-price-change"
            label={l.acceptPriceChange}
            checked={revalidation.accepted}
            disabled={holdCreating}
            onChange={(event) => onAcceptPriceChange(event.target.checked)}
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={holdCreating}
            onClick={onBack}
          >
            {l.back}
          </Button>
          <Button
            type="button"
            disabled={holdCreating || (increased && !revalidation.accepted)}
            loading={holdCreating}
            loadingLabel={l.creatingHold}
            onClick={onCreateHold}
          >
            {l.createHold}
          </Button>
        </div>
      </div>
    );
  } else {
    statusContent = (
      <div className="space-y-4">
        <Alert variant="success">
          <AlertTitle>{l.revalidationReadyTitle}</AlertTitle>
          <AlertDescription>{l.revalidationReadyBody}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={holdCreating}
            onClick={onBack}
          >
            {l.back}
          </Button>
          <Button
            type="button"
            disabled={holdCreating}
            loading={holdCreating}
            loadingLabel={l.creatingHold}
            onClick={onCreateHold}
          >
            {l.createHold}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {statusContent}

      <ReviewSection
        title={l.trip}
        icon={Route}
        editLabel={l.edit}
        editAriaLabel={`${l.edit} ${l.trip}`}
        onEdit={onEditTrip}
        disabled={holdCreating}
      >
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
                    : tripValue(field)}
                </bdi>
              </dd>
            </div>
          ))}
        </dl>
      </ReviewSection>

      <ReviewSection
        title={l.vehicle}
        icon={CarFront}
        editLabel={l.edit}
        editAriaLabel={`${l.edit} ${l.vehicle}`}
        onEdit={onChangeVehicle}
        disabled={holdCreating}
      >
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-foreground-muted">{l.selectedVehicle}</dt>
            <dd className="wrap-anywhere">
              <bdi>{selectedVehicleLabel ?? "—"}</bdi>
            </dd>
          </div>
          {quote && (
            <div className="min-w-0">
              <dt className="text-foreground-muted">{l.quotedAmount}</dt>
              <dd className="wrap-anywhere font-semibold text-brand-primary">
                <bdi>
                  {quote.fareCents !== undefined
                    ? formatUsdFromCents(
                        quote.fareCents,
                        locale,
                        quote.currency,
                      )
                    : formatIllustrativeUsd(
                        quote.amount,
                        locale,
                        quote.currency,
                      )}
                </bdi>{" "}
                <span className="text-xs font-normal text-foreground-muted">
                  (
                  {quote.pricingKind === "fixedPackage"
                    ? l.fixedPackageFare
                    : l.customFare}
                  )
                </span>
              </dd>
            </div>
          )}
        </dl>
      </ReviewSection>

      <ReviewSection
        title={l.details}
        icon={Users}
        editLabel={l.edit}
        editAriaLabel={`${l.edit} ${l.details}`}
        onEdit={onEditDetails}
        disabled={holdCreating}
      >
        {details ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-foreground-muted">{l.details}</dt>
              <dd>{details.other ? l.other : l.self}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-foreground-muted">{l.name}</dt>
              <dd className="wrap-anywhere">
                <bdi>{details.name}</bdi>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-foreground-muted">{l.phone}</dt>
              <dd className="wrap-anywhere">
                <bdi>{details.phone}</bdi>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-foreground-muted">{l.email}</dt>
              <dd className="wrap-anywhere">
                <bdi>{details.email}</bdi>
              </dd>
            </div>
            {details.other && (
              <>
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{l.passengerName}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{details.passengerName}</bdi>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{l.passengerPhone}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{details.passengerPhone}</bdi>
                  </dd>
                </div>
              </>
            )}
            {details.airport && (
              <div className="min-w-0">
                <dt className="text-foreground-muted">{l.airport}</dt>
                <dd className="wrap-anywhere">
                  <bdi>{details.flight.trim() || "—"}</bdi>
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-sm text-foreground-muted">—</p>
        )}
      </ReviewSection>
    </div>
  );
}
