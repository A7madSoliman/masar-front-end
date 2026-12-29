"use client";

import { useEffect, useId, useRef } from "react";
import { CheckCircle2, Info, RotateCcw, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatUsdFromCents } from "@/features/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import type { TripDetailLoadState } from "../hooks/use-corporate-trips";
import { formatTripDateTime } from "../model/format";
import type { CorporateTrip } from "../model/types";
import { TripStatusBadge } from "./trip-status-badge";

type TripsLabels = AppMessages["dashboard"]["trips"];

export interface TripDetailDialogProps {
  open: boolean;
  summaryTrip: CorporateTrip | null;
  detailState: TripDetailLoadState;
  labels: TripsLabels;
  locale: AppLocale;
  onRetry: () => void;
  onClose: () => void;
}

/**
 * Slide-over trip detail built on a native modal `<dialog>`. The browser owns
 * focus containment, Escape dismissal and focus return to the row trigger.
 */
export function TripDetailDialog({
  open,
  summaryTrip,
  detailState,
  labels,
  locale,
  onRetry,
  onClose,
}: TripDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const routeHeadingId = useId();
  const scheduleHeadingId = useId();
  const peopleHeadingId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        dialog.dispatchEvent(new Event("close"));
      }
    }
  }, [open]);

  const trip = detailState.status === "ready" ? detailState.trip : null;
  const displayReference =
    trip?.reference ??
    summaryTrip?.reference ??
    (detailState.status !== "idle" && detailState.status !== "ready"
      ? detailState.reference
      : null);
  const bookedForSomeoneElse = Boolean(trip?.bookedForSomeoneElse);

  return (
    <dialog
      ref={dialogRef}
      data-trip-dialog
      aria-labelledby={open ? titleId : undefined}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current?.close();
        }
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden overscroll-contain bg-transparent p-0 text-foreground backdrop:overflow-hidden backdrop:bg-black/60 backdrop:overscroll-contain"
    >
      {open ? (
        <div className="surface-light ms-auto flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-surface-light text-foreground shadow-[0_0_40px_rgb(0_0_0/0.22)] md:w-[min(32rem,100vw)]">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/70 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="masar-heading-sm text-foreground-strong"
              >
                {labels.detail.title}
              </h2>
              {displayReference ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-foreground-muted">
                  <span>{labels.detail.reference}:</span>
                  <bdi
                    dir="ltr"
                    data-trip-detail-reference
                    className="font-semibold tracking-wide text-foreground"
                  >
                    {displayReference}
                  </bdi>
                </p>
              ) : null}
            </div>
            <button
              autoFocus
              type="button"
              data-trip-detail-close
              onClick={() => dialogRef.current?.close()}
              aria-label={labels.detail.close}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-field text-foreground-muted transition-colors hover:border-border-gold hover:text-foreground"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
            {detailState.status === "loading" ? (
              <div
                aria-busy="true"
                data-trip-detail-loading
                className="space-y-4"
              >
                <p role="status" className="sr-only">
                  {labels.detail.loading}
                </p>
                <Skeleton className="h-32 w-full rounded-[12px]" />
                <Skeleton className="h-28 w-full rounded-[12px]" />
                <Skeleton className="h-36 w-full rounded-[12px]" />
                <Skeleton className="h-24 w-full rounded-[12px]" />
              </div>
            ) : detailState.status === "notFound" ? (
              <div data-trip-detail-not-found>
                <Alert variant="warning" surface="light">
                  <AlertTitle>{labels.detail.notFoundTitle}</AlertTitle>
                  <AlertDescription>
                    {labels.detail.notFoundDescription}
                  </AlertDescription>
                </Alert>
              </div>
            ) : detailState.status === "error" ? (
              <div data-trip-detail-error className="space-y-4">
                <Alert variant="danger" surface="light">
                  <AlertTitle>{labels.detail.errorTitle}</AlertTitle>
                  <AlertDescription>
                    {labels.detail.errorDescription}
                  </AlertDescription>
                </Alert>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  shape="pill"
                  data-trip-detail-retry
                  onClick={onRetry}
                  className="min-h-11"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>{labels.retry}</span>
                </Button>
              </div>
            ) : trip ? (
              <div className="space-y-4">
                <dl className="grid gap-3 rounded-[12px] border border-border/80 bg-surface-field/70 p-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {labels.detail.tripStatus}
                    </dt>
                    <dd className="mt-1">
                      <TripStatusBadge
                        status={trip.status}
                        labels={labels.status}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {labels.detail.paymentStatus}
                    </dt>
                    <dd className="mt-1">
                      <Badge
                        variant="success"
                        surface="light"
                        icon={<CheckCircle2 className="size-3.5" />}
                      >
                        {labels.paymentStatus.paid}
                      </Badge>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {labels.detail.receiptReference}
                    </dt>
                    <dd className="mt-1">
                      <bdi
                        dir="ltr"
                        className="text-sm font-semibold tracking-wide text-foreground"
                      >
                        {trip.receiptReference ?? "—"}
                      </bdi>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {labels.detail.fare}
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-foreground">
                      <bdi dir="ltr">
                        {formatUsdFromCents(
                          trip.fareCents,
                          locale,
                          trip.currency,
                        )}
                      </bdi>
                    </dd>
                  </div>
                </dl>

                <section
                  aria-labelledby={routeHeadingId}
                  className="space-y-2.5"
                >
                  <h3
                    id={routeHeadingId}
                    className="text-sm font-semibold text-foreground-strong"
                  >
                    {labels.detail.route}
                  </h3>
                  <dl className="space-y-2.5 rounded-[12px] border border-border/80 bg-surface-light p-4">
                    <div className="grid gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
                      <dt className="text-xs font-medium text-foreground-muted">
                        {labels.detail.from}
                      </dt>
                      <dd className="text-sm text-foreground">{trip.from}</dd>
                    </div>
                    <div className="grid gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
                      <dt className="text-xs font-medium text-foreground-muted">
                        {labels.detail.to}
                      </dt>
                      <dd className="text-sm text-foreground">
                        {trip.to ?? labels.table.noDropoff}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section
                  aria-labelledby={scheduleHeadingId}
                  className="space-y-2.5"
                >
                  <h3
                    id={scheduleHeadingId}
                    className="text-sm font-semibold text-foreground-strong"
                  >
                    {labels.detail.schedule}
                  </h3>
                  <dl className="grid gap-3 rounded-[12px] border border-border/80 bg-surface-light p-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {labels.detail.scheduledAt}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {formatTripDateTime(trip.scheduledAt, locale)}
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {labels.detail.cairoTime}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {labels.detail.bookedAt}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {formatTripDateTime(trip.bookedAt, locale)}
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {labels.detail.cairoTime}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {labels.detail.service}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {labels.service[trip.service]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {labels.detail.vehicle}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {labels.vehicleClasses[trip.vehicleClassId]}
                        {trip.vehicleModel ? (
                          <span className="mt-0.5 block text-xs text-foreground-muted">
                            {trip.vehicleModel}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section
                  aria-labelledby={peopleHeadingId}
                  className="space-y-2.5"
                >
                  <h3
                    id={peopleHeadingId}
                    className="text-sm font-semibold text-foreground-strong"
                  >
                    {labels.detail.people}
                  </h3>
                  <div className="rounded-[12px] border border-border/80 bg-surface-light p-4">
                    <dl className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-medium text-foreground-muted">
                          {labels.detail.passenger}
                        </dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                          {trip.passengerName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-foreground-muted">
                          {labels.detail.requester}
                        </dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                          {trip.requesterName}
                        </dd>
                      </div>
                    </dl>
                    {bookedForSomeoneElse ? (
                      <p className="mt-3 inline-flex items-center rounded-[var(--radius-pill)] border border-brand-secondary/35 bg-brand-soft px-2.5 py-1 text-xs font-medium text-[#6b4d29]">
                        {labels.detail.bookedForSomeoneElse}
                      </p>
                    ) : null}
                  </div>
                </section>

                <p className="flex items-start gap-2 rounded-[12px] border border-border/70 bg-surface-field/60 p-3 text-xs leading-relaxed text-foreground-muted">
                  <Info
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-brand-link"
                  />
                  <span>{labels.detail.policyNote}</span>
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
