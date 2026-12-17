"use client";

import Image from "next/image";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import type { Timing, VehicleQuote, VehicleSelection } from "./journey";
import type {
  SimulatedVehicleClass,
  VehicleSearchResult,
} from "./vehicle-search";

type Labels = AppMessages["deferred"]["booking"]["journey"];

export function formatIllustrativeUsd(
  amount: number,
  locale: AppLocale,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function VehicleSelectionStep({
  labels,
  locale,
  timing,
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
              className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
            >
              <Skeleton className="h-20 w-28 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-56" />
              </div>
              <Skeleton className="h-10 w-28" />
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
          <p className="mt-1">{labels.errorBody}</p>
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

  const renderClassCard = (item: SimulatedVehicleClass) => {
    const classSelected =
      selection?.kind === "class" && selection.classId === item.id;
    const anyModelSelected =
      selection?.kind === "model" && selection.classId === item.id;
    const isCardActive = classSelected || anyModelSelected;
    const disabled = !item.available || !item.eligibleForCapacity;

    return (
      <article
        key={item.id}
        className={`rounded-xl border p-4 transition-colors ${
          isCardActive
            ? "border-brand-primary bg-surface-elevated"
            : "border-border"
        } ${disabled ? "opacity-65" : ""}`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-border sm:h-24 sm:w-36">
              <Image
                src={item.imageSrc}
                alt={labels.classes[item.id]}
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-foreground">
                  {labels.classes[item.id]}
                </h3>
                <Badge variant={disabled ? "neutral" : "brand"}>
                  {disabled ? labels.capacityExceeded : labels.available}
                </Badge>
              </div>
              <p className="text-sm text-foreground-muted">
                {labels.maxPassengers}: <bdi>{item.maxPassengers}</bdi> ·{" "}
                {labels.maxLuggage}: <bdi>{item.maxLuggage}</bdi>
              </p>
              <p className="text-lg font-semibold text-brand-primary">
                <bdi>{formatIllustrativeUsd(item.amount, locale)}</bdi>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch sm:items-end">
            <Button
              type="button"
              variant={classSelected ? "primary" : "outline"}
              aria-pressed={classSelected}
              disabled={disabled}
              onClick={() =>
                onSelect({
                  selection: { kind: "class", classId: item.id },
                  quote: {
                    classId: item.id,
                    amount: item.amount,
                    currency: item.currency,
                    pricingKind: item.pricingKind,
                  },
                  available: item.available,
                  eligibleForCapacity: item.eligibleForCapacity,
                })
              }
            >
              {classSelected ? labels.selected : labels.selectClass}
            </Button>
          </div>
        </div>

        {timing === "scheduled" && item.models.length > 0 && !disabled && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="mb-2 text-xs text-foreground-muted">
              {labels.selectModel}
            </p>
            <div className="flex flex-wrap gap-2">
              {item.models.map((model) => {
                const modelSelected =
                  selection?.kind === "model" &&
                  selection.classId === item.id &&
                  selection.modelId === model.id;
                return (
                  <Button
                    key={model.id}
                    type="button"
                    size="sm"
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
                          modelId: model.id,
                          modelName: model.name,
                          amount: model.amount,
                          currency: item.currency,
                          pricingKind: item.pricingKind,
                        },
                        available: model.available,
                        eligibleForCapacity: item.eligibleForCapacity,
                      })
                    }
                  >
                    <bdi>{model.name}</bdi> ·{" "}
                    <bdi>{formatIllustrativeUsd(model.amount, locale)}</bdi>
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-foreground-muted">
        <p>{labels.simulationNotice}</p>
        <Badge variant="neutral">
          {result.pricingKind === "fixedPackage"
            ? labels.fixedPackageFare
            : labels.customFare}
        </Badge>
      </div>

      {timing === "onDemand" && (
        <p className="text-sm text-foreground-muted">
          {labels.onDemandClassOnly}
        </p>
      )}

      <div className="space-y-3">{result.classes.map(renderClassCard)}</div>

      <div className="space-y-2 border-t border-border pt-4">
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
