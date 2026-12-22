"use client";

import { useCallback, useId, useState } from "react";
import {
  ChevronDown,
  Info,
  ReceiptText,
  RotateCcw,
  Search,
  SearchX,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldControlVariants } from "@/components/ui/field-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { formatIllustrativeUsd } from "@/features/booking";
import {
  fillTemplate,
  formatCount,
  formatTripDateTime,
} from "@/lib/format-workspace";
import { PERSONAL_BOOKINGS } from "../model/fixtures";
import {
  DEFAULT_PERSONAL_BOOKING_FILTERS,
  filterPersonalBookings,
  hasActivePersonalBookingFilters,
  PERSONAL_BOOKING_STATUS_FILTERS,
  type PersonalBookingFilters,
} from "../model/selectors";
import type { PersonalBooking } from "../model/types";
import { AccountEmptyState } from "./account-empty-state";
import { AccountBookingStatusBadge } from "./account-status-badge";
import { BookingPrintReceipt } from "./booking-print-receipt";
import { BookingReceiptDialog } from "./booking-receipt-dialog";

type AccountLabels = AppMessages["account"];

export type AccountBookingsData =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; bookings: readonly PersonalBooking[] };

export const DEFAULT_ACCOUNT_BOOKINGS_DATA: AccountBookingsData = {
  status: "ready",
  bookings: PERSONAL_BOOKINGS,
};

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function BookingsHeader({ labels }: { labels: AccountLabels }) {
  const copy = labels.bookings;
  return (
    <header data-account-bookings-header className="space-y-2">
      <p className="text-xs font-semibold tracking-[0.14em] text-brand-link uppercase">
        {copy.eyebrow}
      </p>
      <h1 className="masar-heading-md text-foreground-strong">{copy.title}</h1>
      <p className="max-w-2xl text-sm text-foreground-muted">
        {copy.description}
      </p>
      <p
        data-account-preview-note
        className="inline-flex max-w-2xl items-start gap-2 rounded-[10px] border border-border/70 bg-surface-light/80 px-3 py-2 text-xs leading-relaxed text-foreground-muted"
      >
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0 text-brand-link"
        />
        <span>{copy.simulationNote}</span>
      </p>
    </header>
  );
}

function BookingsTable({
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
  onOpen: (bookingId: string) => void;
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
                <span className="mt-0.5 block text-xs text-foreground-muted">
                  {copy.table.receipt}{" "}
                  <bdi dir="ltr" className="tracking-wide">
                    {booking.receiptReference}
                  </bdi>
                </span>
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
                    <span className="text-foreground">{booking.to}</span>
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
                  {formatIllustrativeUsd(booking.paidUsd, locale)}
                </bdi>
              </td>
              <td className="px-4 py-3 text-end">
                <button
                  type="button"
                  data-booking-details-trigger
                  aria-label={fillTemplate(copy.table.openDetailsFor, {
                    reference: booking.reference,
                  })}
                  onClick={() => onOpen(booking.id)}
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

function BookingsMobileList({
  bookings,
  labels,
  locale,
  onOpen,
}: {
  bookings: readonly PersonalBooking[];
  labels: AccountLabels;
  locale: AppLocale;
  onOpen: (bookingId: string) => void;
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
              <p className="mt-0.5 text-xs text-foreground-muted">
                {copy.table.receipt}{" "}
                <bdi dir="ltr" className="tracking-wide">
                  {booking.receiptReference}
                </bdi>
              </p>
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
                  <span className="text-foreground">{booking.to}</span>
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
                  {formatIllustrativeUsd(booking.paidUsd, locale)}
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
            onClick={() => onOpen(booking.id)}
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

function BookingsLoading({ labels }: { labels: AccountLabels }) {
  const copy = labels.bookings;
  return (
    <div className="space-y-5 print:hidden">
      <BookingsHeader labels={labels} />
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border/70 p-4 sm:p-5">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-6 w-10 rounded-[var(--radius-pill)]" />
        </div>
        <div aria-busy="true" className="space-y-4 p-4 sm:p-5">
          <p role="status" className="sr-only">
            {copy.loading}
          </p>
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-44" />
            <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-64" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

/**
 * Personal bookings list with in-memory status and search filters, a semantic
 * desktop table, stacked mobile cards, an accessible native booking/receipt
 * dialog and a print-only formal MASAR Individual Prepaid Receipt sheet.
 * Filters and selected bookings never enter URLs or Web Storage.
 */
export function AccountBookings({
  labels,
  locale,
  data = DEFAULT_ACCOUNT_BOOKINGS_DATA,
}: {
  labels: AccountLabels;
  locale: AppLocale;
  data?: AccountBookingsData;
}) {
  const [filters, setFilters] = useState<PersonalBookingFilters>(
    DEFAULT_PERSONAL_BOOKING_FILTERS,
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null,
  );
  const statusId = useId();
  const searchId = useId();
  const captionId = useId();
  const copy = labels.bookings;

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_PERSONAL_BOOKING_FILTERS);
  }, []);
  const updateFilters = (patch: Partial<PersonalBookingFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };
  const closeDetails = useCallback(() => {
    setSelectedBookingId(null);
  }, []);

  if (data.status === "loading") {
    return <BookingsLoading labels={labels} />;
  }

  if (data.status === "error") {
    return (
      <div className="space-y-5 print:hidden">
        <BookingsHeader labels={labels} />
        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
          <div className="p-4 sm:p-5">
            <Alert variant="danger" surface="light">
              <AlertTitle>{copy.errorTitle}</AlertTitle>
              <AlertDescription>{copy.errorDescription}</AlertDescription>
            </Alert>
          </div>
        </Card>
      </div>
    );
  }

  const noBookings = data.bookings.length === 0;
  const filteredBookings = noBookings
    ? []
    : filterPersonalBookings(filters, data.bookings);
  const selectedBooking = selectedBookingId
    ? (filteredBookings.find((booking) => booking.id === selectedBookingId) ??
      null)
    : null;
  const noMatches = !noBookings && filteredBookings.length === 0;
  const hasActiveFilters = hasActivePersonalBookingFilters(filters);
  const countLabel = fillTemplate(copy.resultCount, {
    count: formatCount(filteredBookings.length, locale),
  });

  return (
    <>
      <div data-account-bookings-screen className="space-y-5 print:hidden">
        <BookingsHeader labels={labels} />

        <Card
          surface="light"
          padding="none"
          data-account-bookings-card
          className={CARD_CLASS_NAME}
        >
          <div className="flex flex-col gap-4 border-b border-border/70 p-4 sm:p-5 xl:flex-row xl:items-end xl:justify-between xl:gap-x-4">
            <div className="flex min-h-11 flex-wrap items-center gap-2.5">
              <h2 className="masar-heading-sm text-foreground-strong">
                {copy.listTitle}
              </h2>
              <span
                data-booking-count
                aria-label={countLabel}
                className="inline-flex min-h-6 items-center justify-center rounded-[var(--radius-pill)] bg-brand-soft px-2.5 text-sm font-semibold text-brand-link tabular-nums"
              >
                {formatCount(filteredBookings.length, locale)}
              </span>
            </div>

            {!noBookings ? (
              <search
                aria-label={copy.filters.label}
                className="flex min-w-0 flex-1 flex-wrap items-end gap-3 xl:justify-end"
              >
                <div className="w-full space-y-1 sm:w-auto">
                  <label
                    htmlFor={statusId}
                    className="block text-xs font-medium text-foreground-muted"
                  >
                    {copy.filters.status}
                  </label>
                  <div className="relative">
                    <select
                      id={statusId}
                      data-booking-status-filter
                      value={filters.status}
                      onChange={(event) =>
                        updateFilters({
                          status: event.target
                            .value as PersonalBookingFilters["status"],
                        })
                      }
                      className={cn(
                        fieldControlVariants({
                          surface: "light",
                          shape: "pill",
                        }),
                        "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                      )}
                    >
                      {PERSONAL_BOOKING_STATUS_FILTERS.map((status) => (
                        <option key={status} value={status}>
                          {status === "all"
                            ? copy.filters.allStatuses
                            : labels.status[status]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
                    />
                  </div>
                </div>

                <div className="w-full space-y-1 sm:min-w-[14rem] sm:flex-1 xl:w-[19rem] xl:flex-none">
                  <label
                    htmlFor={searchId}
                    className="block text-xs font-medium text-foreground-muted"
                  >
                    {copy.filters.search}
                  </label>
                  <Input
                    id={searchId}
                    data-booking-search
                    type="search"
                    value={filters.query}
                    onChange={(event) =>
                      updateFilters({ query: event.target.value })
                    }
                    placeholder={copy.filters.searchPlaceholder}
                    surface="light"
                    shape="pill"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    startAdornment={<Search className="size-4" />}
                    className="h-12 min-h-12 px-4 py-2 ps-10 text-base"
                  />
                </div>

                {hasActiveFilters && filteredBookings.length > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    shape="pill"
                    data-booking-reset
                    onClick={resetFilters}
                    className="min-h-12 w-full px-3 text-sm sm:w-auto"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    {copy.filters.reset}
                  </Button>
                ) : null}
              </search>
            ) : null}
          </div>

          <p role="status" className="sr-only">
            {countLabel}
          </p>

          {noBookings ? (
            <AccountEmptyState
              marker="bookings"
              icon={<ReceiptText aria-hidden="true" className="size-6" />}
              title={copy.emptyTitle}
              description={copy.emptyDescription}
            />
          ) : noMatches ? (
            <AccountEmptyState
              marker="no-matches"
              icon={<SearchX aria-hidden="true" className="size-6" />}
              title={copy.noMatchesTitle}
              description={copy.noMatchesDescription}
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  shape="pill"
                  data-booking-reset
                  onClick={resetFilters}
                  className="mt-2 min-h-11"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  {copy.filters.reset}
                </Button>
              }
            />
          ) : (
            <>
              <BookingsTable
                bookings={filteredBookings}
                labels={labels}
                locale={locale}
                captionId={captionId}
                onOpen={setSelectedBookingId}
              />
              <BookingsMobileList
                bookings={filteredBookings}
                labels={labels}
                locale={locale}
                onOpen={setSelectedBookingId}
              />
            </>
          )}
        </Card>

        <BookingReceiptDialog
          booking={selectedBooking}
          labels={labels}
          locale={locale}
          onClose={closeDetails}
        />
      </div>

      {selectedBooking ? (
        <BookingPrintReceipt
          booking={selectedBooking}
          labels={labels}
          locale={locale}
        />
      ) : null}
    </>
  );
}
