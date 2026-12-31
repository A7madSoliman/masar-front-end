"use client";

import { useEffect, useId, useRef } from "react";
import { Ban, Info, Printer, RotateCcw, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { formatUsdFromCents } from "@/features/booking";
import { formatTripDateTime } from "@/lib/format-workspace";
import {
  formatCardSummary,
  isBookingCancellable,
} from "../model/account-api-adapter";
import type {
  PersonalBooking,
  PersonalBookingDetailBundle,
} from "../model/types";
import type { CancelBookingNotice } from "../hooks/use-account-bookings";
import {
  AccountBookingStatusBadge,
  AccountPaidOnlineBadge,
} from "./account-status-badge";

type AccountLabels = AppMessages["account"];
export type BookingReceiptLabels = Pick<
  AccountLabels,
  | "bookings"
  | "status"
  | "paymentStatus"
  | "service"
  | "timing"
  | "vehicleClasses"
>;

export type BookingDetailLoadState =
  | { status: "idle" }
  | { status: "loading"; reference: string }
  | { status: "error"; reference: string }
  | { status: "ready"; bundle: PersonalBookingDetailBundle };

export interface BookingReceiptDialogProps {
  open: boolean;
  summaryBooking: PersonalBooking | null;
  detailState: BookingDetailLoadState;
  labels: BookingReceiptLabels;
  locale: AppLocale;
  cancelNotice?: CancelBookingNotice | null;
  onRequestCancel?: () => void;
  onRetry?: () => void;
  onClose: () => void;
}

/**
 * Booking and individual prepaid receipt viewer built on a native modal
 * `<dialog>`. Consumes authoritative detail from
 * `GET /api/v1/account/bookings/:reference` so print and card metadata never
 * rely on lean list fields.
 */
export function BookingReceiptDialog({
  open,
  summaryBooking,
  detailState,
  labels,
  locale,
  cancelNotice,
  onRequestCancel,
  onRetry,
  onClose,
}: BookingReceiptDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const routeHeadingId = useId();
  const scheduleHeadingId = useId();
  const peopleHeadingId = useId();
  const copy = labels.bookings.dialog;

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

  const readyBundle =
    detailState.status === "ready" ? detailState.bundle : null;
  const booking = readyBundle?.booking ?? summaryBooking;
  const receipt = readyBundle?.receipt ?? null;
  const displayReference =
    booking?.reference ??
    (detailState.status === "loading" || detailState.status === "error"
      ? detailState.reference
      : "");

  const receiptReference =
    receipt?.receiptReference ?? booking?.receiptReference ?? null;
  const payment = receipt?.payment ?? readyBundle?.booking.payment ?? null;
  const cardSummary = formatCardSummary(payment?.cardBrand, payment?.cardLast4);
  const bookedForSomeoneElse = Boolean(
    booking && booking.passengerName !== booking.bookingContactName,
  );
  const vehicleDetail = booking
    ? (booking.vehicleModel ??
      (booking.timing === "onDemand"
        ? copy.onDemandVehicle
        : copy.classOnlyVehicle))
    : null;
  const canPrint = detailState.status === "ready" && Boolean(readyBundle);
  const canCancel = Boolean(
    onRequestCancel &&
    detailState.status === "ready" &&
    readyBundle &&
    isBookingCancellable(readyBundle.booking),
  );

  return (
    <dialog
      ref={dialogRef}
      data-booking-dialog
      aria-labelledby={open ? titleId : undefined}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current?.close();
        }
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden overscroll-contain bg-transparent p-0 text-foreground backdrop:overflow-hidden backdrop:bg-black/60 backdrop:overscroll-contain print:hidden"
    >
      {open ? (
        <div className="surface-light ms-auto flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-surface-light text-foreground shadow-[0_0_40px_rgb(0_0_0/0.22)] md:w-[min(34rem,100vw)]">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/70 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="masar-heading-sm text-foreground-strong"
              >
                {copy.title}
              </h2>
              {displayReference ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-foreground-muted">
                  <span>{copy.reference}:</span>
                  <bdi
                    dir="ltr"
                    data-receipt-dialog-reference
                    className="font-semibold tracking-wide whitespace-nowrap text-foreground"
                  >
                    {displayReference}
                  </bdi>
                </p>
              ) : null}
            </div>
            <button
              autoFocus
              type="button"
              data-receipt-close
              onClick={() => dialogRef.current?.close()}
              aria-label={copy.close}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-field text-foreground-muted transition-colors hover:border-border-gold hover:text-foreground"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
            {detailState.status === "loading" ? (
              <div
                aria-busy="true"
                data-receipt-detail-loading
                className="space-y-4"
              >
                <p role="status" className="sr-only">
                  {copy.loadingDetail}
                </p>
                <Skeleton className="h-32 w-full rounded-[12px]" />
                <Skeleton className="h-24 w-full rounded-[12px]" />
                <Skeleton className="h-36 w-full rounded-[12px]" />
              </div>
            ) : detailState.status === "error" ? (
              <div data-receipt-detail-error className="space-y-4">
                <Alert variant="danger" surface="light">
                  <AlertDescription>{copy.detailError}</AlertDescription>
                </Alert>
                {onRetry ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    shape="pill"
                    data-receipt-detail-retry
                    onClick={onRetry}
                    className="min-h-11"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    <span>{copy.retry}</span>
                  </Button>
                ) : null}
              </div>
            ) : booking ? (
              <div className="space-y-4">
                {cancelNotice ? (
                  <div
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    data-cancel-booking-notice={cancelNotice.variant}
                    data-cancel-booking-code={cancelNotice.code ?? undefined}
                  >
                    <Alert
                      variant={
                        cancelNotice.variant === "success"
                          ? "success"
                          : "danger"
                      }
                      surface="light"
                      role="presentation"
                    >
                      <AlertDescription>
                        {cancelNotice.message}
                      </AlertDescription>
                    </Alert>
                  </div>
                ) : null}
                <dl className="grid gap-3 rounded-[12px] border border-border/80 bg-surface-field/70 p-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {copy.tripStatus}
                    </dt>
                    <dd className="mt-1">
                      <AccountBookingStatusBadge
                        status={booking.status}
                        labels={labels.status}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {copy.paymentStatus}
                    </dt>
                    <dd className="mt-1">
                      <AccountPaidOnlineBadge labels={labels.paymentStatus} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {copy.receipt}
                    </dt>
                    <dd className="mt-1">
                      {receiptReference ? (
                        <bdi
                          dir="ltr"
                          data-receipt-dialog-receipt
                          className="text-sm font-semibold tracking-wide whitespace-nowrap text-foreground"
                        >
                          {receiptReference}
                        </bdi>
                      ) : (
                        <span
                          data-receipt-dialog-receipt-missing
                          className="text-xs text-foreground-muted"
                        >
                          {copy.noReceipt}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      {copy.fare}
                    </dt>
                    <dd
                      data-receipt-dialog-fare
                      className="mt-1 text-base font-semibold text-foreground tabular-nums"
                    >
                      <bdi dir="ltr">
                        {formatUsdFromCents(
                          receipt?.amountCents ?? booking.fareCents,
                          locale,
                        )}
                      </bdi>
                    </dd>
                  </div>
                  {cardSummary ? (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.paymentMethod}
                      </dt>
                      <dd
                        data-receipt-dialog-card
                        className="mt-1 text-sm font-medium text-foreground"
                      >
                        <bdi dir="ltr">{cardSummary}</bdi>
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <p className="flex items-start gap-2 rounded-[12px] border border-border/70 bg-brand-soft/50 p-3 text-xs leading-relaxed text-foreground-muted">
                  <Info
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-brand-link"
                  />
                  <span>{copy.receiptDescription}</span>
                </p>

                <section
                  aria-labelledby={routeHeadingId}
                  className="space-y-2.5"
                >
                  <h3
                    id={routeHeadingId}
                    className="text-sm font-semibold text-foreground-strong"
                  >
                    {copy.route}
                  </h3>
                  <dl className="space-y-2.5 rounded-[12px] border border-border/80 bg-surface-light p-4">
                    <div className="grid gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.from}
                      </dt>
                      <dd className="text-sm text-foreground">
                        {booking.from}
                      </dd>
                    </div>
                    <div className="grid gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.to}
                      </dt>
                      <dd className="text-sm text-foreground">
                        {booking.to ?? copy.noDropoff}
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
                    {copy.schedule}
                  </h3>
                  <dl className="grid gap-3 rounded-[12px] border border-border/80 bg-surface-light p-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {booking.timing === "onDemand"
                          ? copy.requestedAt
                          : copy.scheduledAt}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {formatTripDateTime(booking.scheduledAt, locale)}
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {copy.cairoTime}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.bookedAt}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {formatTripDateTime(booking.bookedAt, locale)}
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {copy.cairoTime}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.service}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {labels.service[booking.service]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.timing}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {labels.timing[booking.timing]}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium text-foreground-muted">
                        {copy.vehicle}
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {labels.vehicleClasses[booking.vehicleClassId]}
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {vehicleDetail}
                        </span>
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
                    {copy.people}
                  </h3>
                  <div className="rounded-[12px] border border-border/80 bg-surface-light p-4">
                    <dl className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-medium text-foreground-muted">
                          {copy.passenger}
                        </dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                          {booking.passengerName}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-foreground-muted">
                          {copy.bookingContact}
                        </dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                          {booking.bookingContactName}
                        </dd>
                        <dd className="mt-0.5 text-xs break-all text-foreground-muted">
                          <bdi dir="ltr">{booking.bookingContactEmail}</bdi>
                        </dd>
                      </div>
                    </dl>
                    {bookedForSomeoneElse ? (
                      <p className="mt-3 inline-flex items-center rounded-[var(--radius-pill)] border border-brand-secondary/35 bg-brand-soft px-2.5 py-1 text-xs font-medium text-[#6b4d29]">
                        {copy.bookedForSomeoneElse}
                      </p>
                    ) : null}
                  </div>
                </section>

                <p className="flex items-start gap-2 rounded-[12px] border border-border/70 bg-surface-field/60 p-3 text-xs leading-relaxed text-foreground-muted">
                  <Info
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-brand-link"
                  />
                  <span>{copy.policyNote}</span>
                </p>
              </div>
            ) : null}
          </div>

          <div className="shrink-0 space-y-2 border-t border-border/70 bg-surface-light px-4 py-3 sm:px-5">
            <Button
              type="button"
              variant="primary"
              size="md"
              shape="pill"
              disabled={!canPrint}
              data-receipt-print-trigger
              onClick={() => window.print()}
              className="min-h-12 w-full"
            >
              <Printer aria-hidden="true" className="size-4" />
              <span>{copy.print}</span>
            </Button>
            {canCancel ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                shape="pill"
                data-booking-cancel-trigger
                onClick={onRequestCancel}
                className="min-h-11 w-full border-danger-fg/50 text-danger-fg hover:border-danger-fg hover:bg-danger-bg/60"
              >
                <Ban aria-hidden="true" className="size-4" />
                <span>{labels.bookings.cancel.action}</span>
              </Button>
            ) : null}
            <p className="text-xs leading-relaxed text-foreground-muted">
              {copy.printHint}
            </p>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
