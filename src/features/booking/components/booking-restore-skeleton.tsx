"use client";

import { Check, Route } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import {
  PERSISTED_BOOKING_STEPS,
  type PersistedBookingStep,
} from "../model/draft-storage";
import { steps } from "../model/journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];

function StepperSkeleton({
  step,
  labels,
}: {
  step: PersistedBookingStep;
  labels: Labels;
}) {
  const currentIndex = steps.indexOf(step);
  const stepProgress = labels.stepOf
    .replace("{current}", String(currentIndex + 1))
    .replace("{total}", String(steps.length));

  return (
    <div className="space-y-4" data-booking-skeleton-stepper={step}>
      <div className="space-y-2 lg:hidden">
        <p className="text-sm font-medium text-brand-primary">
          {stepProgress} — {labels[step]}
        </p>
        <div className="h-1.5 overflow-hidden rounded-[var(--radius-pill)] bg-surface-subtle">
          <div
            className="h-full rounded-[var(--radius-pill)] [background-image:var(--gradient-brand-cta)]"
            style={{
              width: `${((currentIndex + 1) / steps.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <ol className="hidden gap-3 lg:grid lg:grid-cols-7">
        {steps.map((item, index) => {
          const state =
            item === step
              ? "active"
              : index < currentIndex
                ? "completed"
                : "upcoming";
          return (
            <li
              key={item}
              className={cn(
                "flex min-h-16 items-start gap-2 rounded-[var(--radius-md)] border px-3 py-3 text-sm",
                state === "active" &&
                  "border-brand-primary bg-brand-primary/10 text-brand-primary shadow-[var(--shadow-gold-glow)]",
                state === "completed" &&
                  "border-border-gold bg-surface-elevated text-foreground",
                state === "upcoming" &&
                  "border-border bg-surface/40 text-foreground-muted",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-pill)] border text-xs font-semibold",
                  state === "active" &&
                    "border-brand-primary bg-brand-primary text-brand-ink",
                  state === "completed" &&
                    "border-brand-primary/50 bg-brand-primary/15 text-brand-primary",
                  state === "upcoming" &&
                    "border-border text-foreground-subtle",
                )}
              >
                {state === "completed" ? (
                  <Check aria-hidden="true" className="size-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="min-w-0 font-medium leading-snug">
                {labels[item]}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function TripStepSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:grid-cols-2 sm:p-5">
        {[0, 1].map((index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-12 w-full rounded-[var(--radius-pill)]" />
          </div>
        ))}
      </div>
      {[0, 1, 2].map((section) => (
        <div
          key={section}
          className="space-y-3 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5"
        >
          <Skeleton className="h-4 w-28" />
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((field) => (
              <div key={field} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-12 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-end">
        <Skeleton className="h-11 w-full rounded-[var(--radius-pill)] sm:w-36" />
      </div>
    </div>
  );
}

function VehicleStepSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-6 w-36 rounded-[var(--radius-pill)]" />
      </div>
      <div className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-3">
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="space-y-4">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            data-booking-skeleton-vehicle-card=""
            className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
              <Skeleton className="h-20 w-28 shrink-0 rounded-[var(--radius-sm)] sm:h-24 sm:w-36" />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-5 w-20 rounded-[var(--radius-pill)]" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-5 w-28 rounded-[var(--radius-pill)]" />
                  <Skeleton className="h-5 w-24 rounded-[var(--radius-pill)]" />
                </div>
                <Skeleton className="h-6 w-20" />
              </div>
            </div>
            <Skeleton className="h-10 w-full shrink-0 rounded-[var(--radius-pill)] sm:w-32" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <Skeleton className="h-10 w-24 rounded-[var(--radius-pill)]" />
        <Skeleton className="h-10 w-32 rounded-[var(--radius-pill)]" />
      </div>
    </div>
  );
}

function GatewayStepSkeleton() {
  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-5 w-44" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-12 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-12 w-full" />
        </div>
        <Skeleton className="h-11 w-full rounded-[var(--radius-pill)]" />
        <Skeleton className="h-11 w-full rounded-[var(--radius-pill)]" />
      </div>
      <div className="space-y-3 rounded-[var(--radius-md)] border border-border-gold bg-surface p-4 sm:p-5">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-11 w-full rounded-[var(--radius-pill)]" />
      </div>
    </div>
  );
}

function DetailsStepSkeleton() {
  return (
    <div className="space-y-5">
      <div className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-3">
        <Skeleton className="h-4 w-4/5" />
      </div>
      <div className="space-y-3 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-full max-w-md rounded-[var(--radius-pill)]" />
      </div>
      <div className="space-y-4 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
        <Skeleton className="h-4 w-36" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-12 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
      <div className="rounded-[var(--radius-md)] border border-border-gold/70 bg-surface-elevated p-4">
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="flex flex-wrap justify-between gap-3">
        <Skeleton className="h-10 w-24 rounded-[var(--radius-pill)]" />
        <Skeleton className="h-10 w-40 rounded-[var(--radius-pill)]" />
      </div>
    </div>
  );
}

function ReviewStepSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-[var(--radius-md)] border border-border-gold/60 bg-surface-elevated p-4">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-full" />
        <div className="flex flex-wrap gap-3 pt-1">
          <Skeleton className="h-10 w-24 rounded-[var(--radius-pill)]" />
          <Skeleton className="h-10 w-52 rounded-[var(--radius-pill)]" />
        </div>
      </div>
      {[0, 1, 2].map((section) => (
        <div
          key={section}
          className="space-y-3 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-12" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function PaymentStepSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 sm:p-5">
        <Skeleton className="h-6 w-36 rounded-[var(--radius-pill)]" />
        <Skeleton className="h-6 w-28" />
      </div>
      <div className="space-y-4 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 sm:p-5">
        <Skeleton className="h-10 w-full rounded-[var(--radius-sm)]" />
        <div className="space-y-3 rounded-[var(--radius-sm)] border border-border bg-surface p-3.5">
          <Skeleton className="h-4 w-44" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-16 rounded-[var(--radius-pill)]" />
            <Skeleton className="h-8 w-24 rounded-[var(--radius-pill)]" />
            <Skeleton className="h-8 w-16 rounded-[var(--radius-pill)]" />
          </div>
          <div className="max-w-xs space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-10 w-24 rounded-[var(--radius-pill)]" />
          <Skeleton className="h-10 w-32 rounded-[var(--radius-pill)]" />
        </div>
      </div>
    </div>
  );
}

function SummarySidebarSkeleton({
  step,
  labels,
}: {
  step: PersistedBookingStep;
  labels: Labels;
}) {
  const isTripStep = step === "trip";
  const rows = isTripStep ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4];

  return (
    <div
      className="hidden lg:sticky lg:top-[calc(var(--site-header-height)+1rem)] lg:block"
      data-booking-skeleton-summary=""
    >
      <div className="rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated p-5 shadow-[var(--shadow-sm)]">
        <div className="masar-heading-sm mb-4 flex items-center gap-2 text-brand-primary">
          <Route aria-hidden="true" className="size-4" />
          <span>{labels.summary}</span>
        </div>
        <div className="space-y-3">
          {rows.map((row) => (
            <div
              key={row}
              data-booking-skeleton-summary-row=""
              className="space-y-1.5"
            >
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-4 w-40" />
            </div>
          ))}
          {!isTripStep ? (
            <div
              data-booking-skeleton-summary-total=""
              className="space-y-1.5 border-t border-border pt-3"
            >
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-5 w-28" />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function renderStepSkeletonBody(step: PersistedBookingStep) {
  switch (step) {
    case "trip":
      return <TripStepSkeleton />;
    case "vehicle":
      return <VehicleStepSkeleton />;
    case "gateway":
      return <GatewayStepSkeleton />;
    case "details":
      return <DetailsStepSkeleton />;
    case "review":
      return <ReviewStepSkeleton />;
    case "payment":
      return <PaymentStepSkeleton />;
  }
}

/**
 * Single step-matched restore skeleton rendered while an active draft is being
 * restored on the client (and per-step inside pre-hydration CSS slots).
 */
export function BookingRestoreSkeleton({
  step,
  labels,
}: {
  step: PersistedBookingStep;
  labels: Labels;
}) {
  return (
    <div className="space-y-6" data-booking-skeleton-step={step}>
      <StepperSkeleton step={step} labels={labels} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,13fr)_minmax(18rem,7fr)] lg:items-start">
        <div className="min-w-0 space-y-5">
          <div className="rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
          <div className="rounded-[var(--radius-lg)] border border-border-gold bg-surface p-5 shadow-[var(--shadow-sm)] sm:p-7">
            <Skeleton className="mb-5 h-7 w-48" />
            {renderStepSkeletonBody(step)}
          </div>
        </div>
        <SummarySidebarSkeleton step={step} labels={labels} />
      </div>
    </div>
  );
}

/**
 * Pre-hydration CSS-gated skeleton slots keyed on `html[data-booking-draft-step]`.
 * Hidden for fresh visitors and `<noscript>`; paints the exact matching step
 * skeleton before first paint when a non-expired draft is present.
 */
export function BookingPreloadSkeletons({ labels }: { labels: Labels }) {
  return (
    <div data-booking-restore-skeleton="preload" aria-hidden="true">
      {PERSISTED_BOOKING_STEPS.map((step) => (
        <BookingRestoreSkeleton key={step} step={step} labels={labels} />
      ))}
    </div>
  );
}
