import { BrandMark } from "@/components/layout/brand-mark";
import type { AppLocale } from "@/lib/i18n/routing";
import { formatUsdFromCents } from "@/features/booking";
import { formatTripDateTime } from "@/lib/format-workspace";
import { formatCardSummary } from "../model/account-api-adapter";
import type { PersonalBookingDetailBundle } from "../model/types";
import {
  AccountBookingStatusBadge,
  AccountPaidOnlineBadge,
} from "./account-status-badge";
import type { BookingReceiptLabels } from "./booking-receipt-dialog";

/**
 * Formal print-only MASAR Individual Prepaid Receipt sheet rendered outside
 * the modal dialog strictly from authoritative backend detail/snapshot data.
 */
export function BookingPrintReceipt({
  detail,
  labels,
  locale,
}: {
  detail: PersonalBookingDetailBundle;
  labels: BookingReceiptLabels;
  locale: AppLocale;
}) {
  const { booking, receipt } = detail;
  const copy = labels.bookings.print;
  const snapshot = receipt?.snapshot ?? null;

  const receiptReference =
    snapshot?.receiptReference ??
    receipt?.receiptReference ??
    booking.receiptReference;
  const tripReference = snapshot?.tripReference ?? booking.reference;
  const passengerName = snapshot?.passengerName ?? booking.passengerName;
  const contactName = snapshot?.contactName ?? booking.bookingContactName;
  const contactEmail = snapshot?.contactEmail ?? booking.bookingContactEmail;
  const from = snapshot?.pickupLocation ?? booking.from;
  const to = snapshot !== null ? snapshot.dropoffLocation : booking.to;
  const scheduledAt = snapshot?.scheduledAt ?? booking.scheduledAt;
  const bookedAt = snapshot?.bookedAt ?? booking.bookedAt;
  const amountCents =
    snapshot?.amountCents ?? receipt?.amountCents ?? booking.fareCents;
  const payment = receipt?.payment ?? booking.payment;
  const cardSummary = formatCardSummary(
    snapshot?.cardBrand ?? payment?.cardBrand,
    snapshot?.cardLast4 ?? payment?.cardLast4,
  );
  const bookedForSomeoneElse = passengerName !== contactName;
  const vehicleModel = snapshot?.vehicleModel ?? booking.vehicleModel;
  const vehicleDetail =
    vehicleModel ??
    (booking.timing === "onDemand"
      ? labels.bookings.dialog.onDemandVehicle
      : labels.bookings.dialog.classOnlyVehicle);

  return (
    <article
      data-receipt-print
      data-print-reference={tripReference}
      className="hidden text-black print:block"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-black/80 pb-4 sm:gap-6">
        <div className="flex min-w-0 items-start gap-4">
          <BrandMark
            brand={copy.brand}
            variant="header"
            className="[&>span]:text-brand-link"
          />
          <div className="min-w-0 space-y-1">
            <h2 className="font-display text-xl font-semibold text-foreground-strong">
              {copy.title}
            </h2>
            {receiptReference ? (
              <p className="text-sm text-foreground">
                <span>{copy.receiptReference}: </span>
                <bdi
                  dir="ltr"
                  className="font-semibold tracking-wide whitespace-nowrap"
                >
                  {receiptReference}
                </bdi>
              </p>
            ) : null}
          </div>
        </div>
        <p className="shrink-0 rounded-[var(--radius-pill)] border border-black/40 px-3 py-1 text-xs font-semibold text-foreground">
          {copy.notice}
        </p>
      </header>

      <div className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
        <section className="space-y-2 rounded-[10px] border border-black/20 p-4">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            {copy.customer}
          </h3>
          <dl className="space-y-2">
            <div>
              <dt className="text-xs text-foreground-muted">
                {copy.bookingContact}
              </dt>
              <dd className="font-medium text-foreground">{contactName}</dd>
              <dd className="text-xs text-foreground-muted">
                <bdi dir="ltr">{contactEmail}</bdi>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-foreground-muted">
                {copy.passenger}
              </dt>
              <dd className="font-medium text-foreground">{passengerName}</dd>
            </div>
          </dl>
          {bookedForSomeoneElse ? (
            <p className="text-xs font-medium text-foreground">
              {copy.passengerDiffers}
            </p>
          ) : null}
        </section>

        <section className="space-y-2 rounded-[10px] border border-black/20 p-4">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            {copy.receiptReference}
          </h3>
          <dl className="space-y-2">
            <div>
              <dt className="text-xs text-foreground-muted">
                {copy.tripReference}
              </dt>
              <dd className="font-semibold tracking-wide whitespace-nowrap text-foreground">
                <bdi dir="ltr">{tripReference}</bdi>
              </dd>
            </div>
            {cardSummary ? (
              <div>
                <dt className="text-xs text-foreground-muted">
                  {copy.paymentMethod}
                </dt>
                <dd
                  data-print-payment-card
                  className="font-medium text-foreground"
                >
                  <bdi dir="ltr">{cardSummary}</bdi>
                </dd>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <AccountBookingStatusBadge
                status={booking.status}
                labels={labels.status}
              />
              <AccountPaidOnlineBadge labels={labels.paymentStatus} />
            </div>
          </dl>
        </section>
      </div>

      <section className="mt-5 space-y-2">
        <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
          {copy.route}
        </h3>
        <dl className="grid gap-3 rounded-[10px] border border-black/20 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-foreground-muted">{copy.from}</dt>
            <dd className="mt-0.5 font-medium text-foreground">{from}</dd>
          </div>
          <div>
            <dt className="text-xs text-foreground-muted">{copy.to}</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {to ?? copy.noDropoff}
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-5 space-y-2">
        <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
          {copy.schedule}
        </h3>
        <dl className="grid gap-3 rounded-[10px] border border-black/20 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-foreground-muted">
              {booking.timing === "onDemand"
                ? copy.requestedAt
                : copy.scheduledAt}
            </dt>
            <dd className="mt-0.5 text-foreground">
              {formatTripDateTime(scheduledAt, locale)}
              <span className="ms-1.5 text-xs text-foreground-muted">
                {copy.cairoTime}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-foreground-muted">{copy.bookedAt}</dt>
            <dd className="mt-0.5 text-foreground">
              {formatTripDateTime(bookedAt, locale)}
              <span className="ms-1.5 text-xs text-foreground-muted">
                {copy.cairoTime}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-foreground-muted">{copy.service}</dt>
            <dd className="mt-0.5 text-foreground">
              {labels.service[booking.service]}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-foreground-muted">{copy.vehicle}</dt>
            <dd className="mt-0.5 text-foreground">
              {labels.vehicleClasses[booking.vehicleClassId]}
              <span className="mt-0.5 block text-xs text-foreground-muted">
                {vehicleDetail}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-black/35 pt-4">
        <div className="space-y-1 text-xs text-foreground-muted">
          <p>
            {copy.tripStatus}:{" "}
            <span className="font-medium text-foreground">
              {labels.status[booking.status]}
            </span>
          </p>
          <p>
            {copy.paymentStatus}:{" "}
            <span className="font-medium text-foreground">
              {labels.paymentStatus[booking.paymentStatus]}
            </span>
          </p>
        </div>
        <div className="text-end">
          <p className="text-xs text-foreground-muted">{copy.paidFare}</p>
          <p
            data-print-paid-fare
            className="mt-0.5 text-2xl font-semibold text-foreground-strong tabular-nums"
          >
            <bdi dir="ltr">{formatUsdFromCents(amountCents, locale)}</bdi>
          </p>
        </div>
      </div>

      <footer className="mt-5 border-t border-black/20 pt-3 text-xs text-foreground-muted">
        {copy.footerNote}
      </footer>
    </article>
  );
}
