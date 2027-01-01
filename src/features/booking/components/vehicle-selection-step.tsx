"use client";

import Image from "next/image";
import { Luggage, Users } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { mapBookingErrorCode } from "../model/booking-api-adapter";
import { formatIllustrativeUsd, formatUsdFromCents } from "../model/format";
import type { Timing, VehicleQuote, VehicleSelection } from "../model/journey";
import type {
  SimulatedVehicleClass,
  VehicleSearchResult,
} from "../model/vehicle-search";

type Labels = AppMessages["deferred"]["booking"]["journey"];

function formatLocalizedPassengerCount(
  count: number,
  locale: AppLocale,
  labels: Labels,
): string {
  const safeCount = Math.max(1, Math.trunc(count));
  const mod100 = safeCount % 100;
  let template: string;
  if (safeCount === 1) {
    template = labels.capacityCountPassengersOne;
  } else if (safeCount === 2) {
    template = labels.capacityCountPassengersTwo;
  } else if (locale === "ar" && mod100 >= 3 && mod100 <= 10) {
    template = labels.capacityCountPassengersFew;
  } else {
    template = labels.capacityCountPassengersMany;
  }
  return template.replace("{count}", String(safeCount));
}

function formatLocalizedBagCount(
  count: number,
  locale: AppLocale,
  labels: Labels,
): string {
  const safeCount = Math.max(0, Math.trunc(count));
  const mod100 = safeCount % 100;
  let template: string;
  if (safeCount === 0) {
    template = labels.capacityCountBagsZero;
  } else if (safeCount === 1) {
    template = labels.capacityCountBagsOne;
  } else if (safeCount === 2) {
    template = labels.capacityCountBagsTwo;
  } else if (locale === "ar" && mod100 >= 3 && mod100 <= 10) {
    template = labels.capacityCountBagsFew;
  } else {
    template = labels.capacityCountBagsMany;
  }
  return template.replace("{count}", String(safeCount));
}

function resolveVehicleCardStatus(
  item: SimulatedVehicleClass,
  passengers: number,
  luggage: number,
  locale: AppLocale,
  labels: Labels,
): { reason: "available" | "capacity" | "unavailable"; label: string } {
  if (!item.eligibleForCapacity) {
    const exceedsPassengers = passengers > item.maxPassengers;
    const exceedsLuggage = luggage > item.maxLuggage;
    const passengerLabel = formatLocalizedPassengerCount(
      passengers,
      locale,
      labels,
    );
    const luggageLabel = formatLocalizedBagCount(luggage, locale, labels);
    if (exceedsPassengers && exceedsLuggage) {
      return {
        reason: "capacity",
        label: labels.doesNotFitBoth
          .replace("{passengers}", passengerLabel)
          .replace("{luggage}", luggageLabel),
      };
    }
    if (exceedsPassengers) {
      return {
        reason: "capacity",
        label: labels.doesNotFitPassengers.replace(
          "{passengers}",
          passengerLabel,
        ),
      };
    }
    if (exceedsLuggage) {
      return {
        reason: "capacity",
        label: labels.doesNotFitLuggage.replace("{luggage}", luggageLabel),
      };
    }
    return { reason: "capacity", label: labels.capacityExceeded };
  }
  if (!item.available) {
    return { reason: "unavailable", label: labels.unavailable };
  }
  return { reason: "available", label: labels.available };
}

export function VehicleSelectionStep({
  labels,
  locale,
  timing,
  passengers = 1,
  luggage = 0,
  loading,
  result,
  selection,
  onSelect,
  onRetry,
  onNext,
  onBack,
}: {
  labels: Labels;
  locale: AppLocale;
  timing: Timing;
  passengers?: number;
  luggage?: number;
  loading: boolean;
  result: VehicleSearchResult | null;
  selection?: VehicleSelection;
  onSelect: (payload: {
    selection: VehicleSelection;
    quote: VehicleQuote;
    available: boolean;
    eligibleForCapacity: boolean;
  }) => void;
  onRetry: () => void;
  onNext: () => void;
  onBack: () => void;
}) {
  if (loading || !result) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <p className="text-sm text-foreground-muted">
          {labels.loadingVehicles}
        </p>
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center"
            >
              <Skeleton className="h-20 w-28 shrink-0 rounded-[var(--radius-sm)]" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-4 w-24" />
              </div>
              <Skeleton className="h-10 w-28 rounded-[var(--radius-pill)]" />
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" onClick={onBack}>
          {labels.back}
        </Button>
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="space-y-4">
        <Alert variant="danger">
          <p className="font-semibold">{labels.errorTitle}</p>
          <p className="mt-1">
            {result.errorCode
              ? mapBookingErrorCode(result.errorCode, labels)
              : labels.errorBody}
          </p>
        </Alert>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={onRetry}>
            {labels.retry}
          </Button>
          <Button type="button" variant="outline" onClick={onBack}>
            {labels.editTrip}
          </Button>
        </div>
      </div>
    );
  }

  if (result.status === "empty") {
    return (
      <div className="space-y-4">
        <Alert variant="warning">
          {result.reason === "capacity"
            ? labels.emptyCapacity
            : labels.emptyAvailability}
        </Alert>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={onBack}>
            {labels.editTrip}
          </Button>
          <Button type="button" variant="outline" onClick={onRetry}>
            {labels.retry}
          </Button>
        </div>
      </div>
    );
  }

  const normalizedPassengers = Math.max(1, Math.trunc(passengers));
  const normalizedLuggage = Math.max(0, Math.trunc(luggage));
  const hasCapacityDisabledClasses = result.classes.some(
    (item) => !item.eligibleForCapacity,
  );
  const criteriaSummaryText = labels.vehicleCriteriaSummary
    .replace(
      "{passengers}",
      formatLocalizedPassengerCount(normalizedPassengers, locale, labels),
    )
    .replace(
      "{luggage}",
      formatLocalizedBagCount(normalizedLuggage, locale, labels),
    );

  const renderClassCard = (item: SimulatedVehicleClass) => {
    const classSelected =
      selection?.kind === "class" && selection.classId === item.id;
    const anyModelSelected =
      selection?.kind === "model" && selection.classId === item.id;
    const isCardActive = classSelected || anyModelSelected;
    const disabled = !item.available || !item.eligibleForCapacity;
    const status = resolveVehicleCardStatus(
      item,
      normalizedPassengers,
      normalizedLuggage,
      locale,
      labels,
    );
    const classLabel = item.localizedName ?? labels.classes[item.id];
    const formattedClassFare =
      item.fareCents !== undefined
        ? formatUsdFromCents(item.fareCents, locale, item.currency)
        : formatIllustrativeUsd(item.amount, locale, item.currency);

    return (
      <article
        key={item.id}
        data-vehicle-class={item.id}
        data-selected={isCardActive ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        className={cn(
          "rounded-[var(--radius-md)] border bg-surface-elevated p-4 transition-[border-color,box-shadow,background-color] duration-[var(--duration-fast)] sm:p-5",
          disabled
            ? "cursor-not-allowed border-border opacity-65"
            : isCardActive
              ? "border-brand-primary shadow-[var(--shadow-gold-glow)]"
              : "border-border hover:border-border-gold",
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-border-gold/70 bg-surface-subtle sm:h-24 sm:w-36">
              <Image
                src={item.imageSrc}
                alt={classLabel}
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-foreground-strong">
                  {classLabel}
                </h3>
                <Badge
                  variant={disabled ? "neutral" : "brand"}
                  data-vehicle-status-reason={status.reason}
                  className={
                    disabled ? "whitespace-normal text-start" : undefined
                  }
                >
                  {status.label}
                </Badge>
                {!disabled && item.availableUnits !== undefined && (
                  <Badge variant="neutral">
                    {labels.availableUnits.replace(
                      "{count}",
                      String(item.availableUnits),
                    )}
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="neutral"
                  icon={<Users aria-hidden="true" className="size-3.5" />}
                >
                  {labels.maxPassengers}: <bdi>{item.maxPassengers}</bdi>
                </Badge>
                <Badge
                  variant="neutral"
                  icon={<Luggage aria-hidden="true" className="size-3.5" />}
                >
                  {labels.maxLuggage}: <bdi>{item.maxLuggage}</bdi>
                </Badge>
              </div>
              <p className="text-xl font-semibold text-brand-primary">
                <bdi>{formattedClassFare}</bdi>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch sm:items-end">
            <Button
              type="button"
              variant={classSelected ? "primary" : "outline"}
              aria-pressed={isCardActive}
              disabled={disabled}
              onClick={() =>
                onSelect({
                  selection: { kind: "class", classId: item.id },
                  quote: {
                    classId: item.id,
                    className: classLabel,
                    amount: item.amount,
                    ...(item.fareCents !== undefined
                      ? { fareCents: item.fareCents }
                      : {}),
                    currency: item.currency,
                    pricingKind: item.pricingKind,
                  },
                  available: item.available,
                  eligibleForCapacity: item.eligibleForCapacity,
                })
              }
            >
              {isCardActive ? labels.selected : labels.selectClass}
            </Button>
          </div>
        </div>

        {isCardActive && timing === "scheduled" && item.models.length > 0 && (
          <div className="mt-4 rounded-[var(--radius-sm)] border border-border-gold/60 bg-surface p-3">
            <p className="mb-2 text-xs font-medium text-foreground-muted">
              {labels.selectModel}
            </p>
            <div className="flex flex-wrap gap-2">
              {item.models.map((model) => {
                const modelSelected =
                  selection?.kind === "model" &&
                  selection.classId === item.id &&
                  selection.modelId === model.id;
                const formattedModelFare =
                  model.fareCents !== undefined
                    ? formatUsdFromCents(model.fareCents, locale, item.currency)
                    : formatIllustrativeUsd(
                        model.amount,
                        locale,
                        item.currency,
                      );
                return (
                  <Button
                    key={model.id}
                    type="button"
                    size="sm"
                    shape="pill"
                    variant={modelSelected ? "primary" : "outline"}
                    aria-pressed={modelSelected}
                    disabled={!model.available}
                    onClick={() =>
                      onSelect({
                        selection: {
                          kind: "model",
                          classId: item.id,
                          modelId: model.id,
                        },
                        quote: {
                          classId: item.id,
                          className: classLabel,
                          modelId: model.id,
                          modelName: model.name,
                          amount: model.amount,
                          ...(model.fareCents !== undefined
                            ? { fareCents: model.fareCents }
                            : {}),
                          currency: item.currency,
                          pricingKind: item.pricingKind,
                        },
                        available: model.available,
                        eligibleForCapacity: item.eligibleForCapacity,
                      })
                    }
                  >
                    <bdi>{model.name}</bdi> · <bdi>{formattedModelFare}</bdi>
                  </Button>
                );
              })}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-foreground-muted">
        <p>{labels.simulationNotice}</p>
        <Badge variant="neutral">
          {result.pricingKind === "fixedPackage"
            ? labels.fixedPackageFare
            : labels.customFare}
        </Badge>
      </div>

      <div
        data-vehicle-criteria-summary
        className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-2.5 text-sm text-foreground-muted"
      >
        <span className="font-medium text-foreground">
          {criteriaSummaryText}
        </span>
        {hasCapacityDisabledClasses && (
          <span>{labels.vehicleCriteriaDisabledNote}</span>
        )}
      </div>

      {timing === "onDemand" && (
        <p className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-3 text-sm text-foreground-muted">
          {labels.onDemandClassOnly}
        </p>
      )}

      <div className="space-y-4">{result.classes.map(renderClassCard)}</div>

      <div className="space-y-2 border-t border-border pt-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {labels.back}
          </Button>
          <Button type="button" disabled={!selection} onClick={onNext}>
            {labels.continueNextMilestone}
          </Button>
        </div>
        {!selection && (
          <p className="text-xs text-foreground-muted">
            {labels.nextMilestoneNote}
          </p>
        )}
      </div>
    </div>
  );
}
