"use client";

import { ChevronLeft, ChevronRight, ReceiptText } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatUsdFromCents } from "@/features/booking";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  fillTemplate,
  formatCount,
  formatTripDateTime,
} from "@/lib/format-workspace";
import type { AccountPagination, PersonalBooking } from "../model/types";
import { AccountBookingStatusBadge } from "./account-status-badge";
import type { BookingReceiptLabels } from "./booking-receipt-dialog";

type AccountLabels = BookingReceiptLabels;

export function BookingsTable({
  bookings,
  labels,
  locale,
  captionId,
  onOpen,
}: {
  bookings: readonly PersonalBooking[];
  labels: AccountLabels;
  locale: AppLocale;
  captionId: string;
  onOpen: (booking: PersonalBooking) => void;
}) {
  const copy = labels.bookings;

  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="hidden overflow-x-auto overscroll-contain md:block"
    >
      <table className="w-full min-w-[56rem] border-collapse text-start text-sm">
        <caption id={captionId} className="sr-only">
          {copy.table.caption}
        </caption>
        <thead>
          <tr className="bg-surface-field text-foreground-muted">
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {copy.table.reference}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {copy.table.route}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {copy.table.pickup}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {copy.table.status}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-end text-xs font-medium whitespace-nowrap"
            >
              {copy.table.fare}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-end text-xs font-medium whitespace-nowrap"
            >
              {copy.table.action}
            </th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => (
            <tr
              key={booking.id}
              data-booking-row={booking.id}
              data-booking-reference={booking.reference}
              className="border-t border-border/70 align-middle"
            >
              <th
                scope="row"
                className="px-4 py-3 text-start align-middle font-normal"
              >
                <bdi
                  dir="ltr"
                  className="block text-xs font-semibold tracking-wide whitespace-nowrap text-foreground"
                >
                  {booking.reference}
                </bdi>
                {booking.receiptReference ? (
                  <span className="mt-0.5 block text-xs text-foreground-muted">
                    {copy.table.receipt}{" "}
                    <bdi dir="ltr" className="tracking-wide">
                      {booking.receiptReference}
                    </bdi>
                  </span>
                ) : null}
              </th>
              <td className="px-4 py-3">
                <div className="space-y-0.5">
                  <p className="flex flex-wrap gap-x-1.5 text-xs">
                    <span className="text-foreground-muted">
                      {copy.table.from}
                    </span>
                    <span className="text-foreground">{booking.from}</span>
                  </p>
                  <p className="flex flex-wrap gap-x-1.5 text-xs">
                    <span className="text-foreground-muted">
                      {copy.table.to}
                    </span>
                    <span className="text-foreground">
                      {booking.to ?? copy.table.noDropoff}
                    </span>
                  </p>
                </div>
              </td>
              <td className="px-4 py-3 text-xs whitespace-nowrap text-foreground">
                {formatTripDateTime(booking.scheduledAt, locale)}
                <span className="mt-0.5 block text-xs text-foreground-muted">
                  {copy.table.cairoTime}
                </span>
              </td>
              <td className="px-4 py-3">
                <AccountBookingStatusBadge
                  status={booking.status}
                  labels={labels.status}
                />
              </td>
              <td className="px-4 py-3 text-end font-semibold whitespace-nowrap text-foreground tabular-nums">
                <bdi dir="ltr">
                  {formatUsdFromCents(booking.fareCents, locale)}
                </bdi>
              </td>
              <td className="px-4 py-3 text-end">
                <button
                  type="button"
                  data-booking-details-trigger
                  aria-label={fillTemplate(copy.table.openDetailsFor, {
                    reference: booking.reference,
                  })}
                  onClick={() => onOpen(booking)}
                  className={cn(
                    buttonVariants({
                      variant: "outline",
                      size: "sm",
                      shape: "pill",
                    }),
                    "min-h-11 px-3 text-xs",
                  )}
                >
                  <ReceiptText aria-hidden="true" className="size-3.5" />
                  <span>{copy.table.openDetails}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BookingsMobileList({
  bookings,
  labels,
  locale,
  onOpen,
}: {
  bookings: readonly PersonalBooking[];
  labels: AccountLabels;
  locale: AppLocale;
  onOpen: (booking: PersonalBooking) => void;
}) {
  const copy = labels.bookings;

  return (
    <ul aria-label={copy.table.caption} className="md:hidden">
      {bookings.map((booking) => (
        <li
          key={booking.id}
          data-booking-card={booking.id}
          data-booking-reference={booking.reference}
          className="min-w-0 space-y-3 border-t border-border/70 p-4 first:border-t-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground-muted">
                {copy.table.reference}
              </p>
              <bdi
                dir="ltr"
                className="mt-0.5 block text-xs font-semibold tracking-wide text-foreground"
              >
                {booking.reference}
              </bdi>
              {booking.receiptReference ? (
                <p className="mt-0.5 text-xs text-foreground-muted">
                  {copy.table.receipt}{" "}
                  <bdi dir="ltr" className="tracking-wide">
                    {booking.receiptReference}
                  </bdi>
                </p>
              ) : null}
            </div>
            <AccountBookingStatusBadge
              status={booking.status}
              labels={labels.status}
            />
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2 min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                {copy.table.route}
              </dt>
              <dd className="mt-0.5 space-y-0.5 text-xs">
                <p className="flex flex-wrap gap-x-1.5">
                  <span className="text-foreground-muted">
                    {copy.table.from}
                  </span>
                  <span className="text-foreground">{booking.from}</span>
                </p>
                <p className="flex flex-wrap gap-x-1.5">
                  <span className="text-foreground-muted">{copy.table.to}</span>
                  <span className="text-foreground">
                    {booking.to ?? copy.table.noDropoff}
                  </span>
                </p>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                {copy.table.pickup}
              </dt>
              <dd className="mt-0.5 text-xs text-foreground">
                {formatTripDateTime(booking.scheduledAt, locale)}
                <span className="mt-0.5 block text-xs text-foreground-muted">
                  {copy.table.cairoTime}
                </span>
              </dd>
            </div>
            <div className="min-w-0 text-end">
              <dt className="text-xs font-medium text-foreground-muted">
                {copy.table.fare}
              </dt>
              <dd className="mt-0.5 font-semibold whitespace-nowrap text-foreground tabular-nums">
                <bdi dir="ltr">
                  {formatUsdFromCents(booking.fareCents, locale)}
                </bdi>
              </dd>
            </div>
          </dl>

          <button
            type="button"
            data-booking-details-trigger
            aria-label={fillTemplate(copy.card.openDetailsFor, {
              reference: booking.reference,
            })}
            onClick={() => onOpen(booking)}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm", shape: "pill" }),
              "min-h-12 w-full px-4 text-sm",
            )}
          >
            <ReceiptText aria-hidden="true" className="size-4" />
            <span>{copy.card.openDetails}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function BookingsPagination({
  pagination,
  labels,
  locale,
  onPageChange,
}: {
  pagination: AccountPagination;
  labels: AccountLabels["bookings"]["pagination"];
  locale: AppLocale;
  onPageChange: (nextPage: number) => void;
}) {
  if (pagination.totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={labels.label}
      data-booking-pagination
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-3 sm:px-5"
    >
      <p
        data-booking-page-indicator
        className="text-xs font-medium text-foreground-muted tabular-nums"
      >
        {fillTemplate(labels.pageOf, {
          page: formatCount(pagination.page, locale),
          totalPages: formatCount(pagination.totalPages, locale),
        })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-booking-page-prev
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
          className="min-h-11 px-3.5 text-xs"
        >
          <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          <span>{labels.previous}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-booking-page-next
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
          className="min-h-11 px-3.5 text-xs"
        >
          <span>{labels.next}</span>
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Button>
      </div>
    </nav>
  );
}
