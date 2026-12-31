"use client";

import { useId } from "react";
import { ReceiptText, RotateCcw, SearchX } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppLocale } from "@/lib/i18n/routing";
import { fillTemplate, formatCount } from "@/lib/format-workspace";
import { useAccountBookings } from "../hooks/use-account-bookings";
import type { AccountPagination, PersonalBooking } from "../model/types";
import { AccountEmptyState } from "./account-empty-state";
import {
  BookingsTable,
  BookingsMobileList,
  BookingsPagination,
} from "./account-bookings-list";
import {
  BookingsFilterToolbar,
  BookingsHeader,
  BookingsLoading,
} from "./account-bookings-toolbar";
import { BookingPrintReceipt } from "./booking-print-receipt";
import {
  BookingReceiptDialog,
  type BookingReceiptLabels,
} from "./booking-receipt-dialog";
import { CancelBookingConfirmDialog } from "./cancel-booking-confirm-dialog";

type AccountLabels = BookingReceiptLabels;

export type AccountBookingsData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      bookings: readonly PersonalBooking[];
      pagination: AccountPagination;
    };

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

/**
 * Personal bookings list backed by server-side status filtering, debounced
 * search, sorting, and pagination (`GET /api/v1/account/bookings`), plus
 * authoritative receipt detail loading (`GET /api/v1/account/bookings/:ref`).
 * Filters and selections remain strictly in React state (never URLs/Storage).
 */
export function AccountBookings({
  labels,
  locale,
  data,
}: {
  labels: AccountLabels;
  locale: AppLocale;
  data?: AccountBookingsData;
}) {
  const {
    statusFilter,
    sort,
    searchInput,
    setPage,
    handleSearchChange,
    handleStatusChange,
    handleSortChange,
    resetFilters,
    handleRetryList,
    activeData,
    bookings,
    pagination,
    hasActiveFilters,
    hasLoadedOnce,
    selectedSummary,
    detailState,
    openDetails,
    closeDetails,
    retryDetail,
    cancelDialogOpen,
    cancelPending,
    cancelDialogError,
    cancelNotice,
    openCancelDialog,
    closeCancelDialog,
    confirmCancelBooking,
  } = useAccountBookings({ data, cancelLabels: labels.bookings.cancel });

  const statusId = useId();
  const sortId = useId();
  const searchId = useId();
  const captionId = useId();
  const copy = labels.bookings;

  if (activeData.status === "loading" && !hasLoadedOnce) {
    return <BookingsLoading labels={labels} />;
  }

  if (activeData.status === "error" && !hasLoadedOnce) {
    return (
      <div className="space-y-5 print:hidden">
        <BookingsHeader labels={labels} />
        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
          <div className="space-y-4 p-4 sm:p-5">
            <Alert variant="danger" surface="light">
              <AlertTitle>{copy.errorTitle}</AlertTitle>
              <AlertDescription>{copy.errorDescription}</AlertDescription>
            </Alert>
            {data === undefined ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                shape="pill"
                data-account-bookings-retry
                onClick={handleRetryList}
                className="min-h-11"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>{copy.retry}</span>
              </Button>
            ) : null}
          </div>
        </Card>
      </div>
    );
  }

  const noBookings =
    activeData.status === "ready" &&
    pagination.total === 0 &&
    !hasActiveFilters;
  const noMatches =
    activeData.status === "ready" && pagination.total === 0 && hasActiveFilters;
  const showFilters =
    !noBookings || hasActiveFilters || activeData.status !== "ready";
  const countLabel =
    activeData.status === "ready"
      ? fillTemplate(copy.resultCount, {
          count: formatCount(pagination.total, locale),
        })
      : copy.loading;
  const readyPrintDetail =
    selectedSummary && detailState.status === "ready"
      ? detailState.bundle
      : null;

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
                {activeData.status === "ready"
                  ? formatCount(pagination.total, locale)
                  : "—"}
              </span>
            </div>

            {showFilters ? (
              <BookingsFilterToolbar
                labels={labels}
                statusId={statusId}
                sortId={sortId}
                searchId={searchId}
                statusFilter={statusFilter}
                sort={sort}
                searchInput={searchInput}
                showReset={hasActiveFilters && bookings.length > 0}
                onStatusChange={handleStatusChange}
                onSortChange={handleSortChange}
                onSearchChange={handleSearchChange}
                onReset={resetFilters}
              />
            ) : null}
          </div>

          <p role="status" className="sr-only">
            {countLabel}
          </p>

          {activeData.status === "error" ? (
            <div className="space-y-4 p-4 sm:p-5">
              <Alert variant="danger" surface="light">
                <AlertTitle>{copy.errorTitle}</AlertTitle>
                <AlertDescription>{copy.errorDescription}</AlertDescription>
              </Alert>
              <div className="flex flex-wrap items-center gap-2.5">
                {data === undefined ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    shape="pill"
                    data-account-bookings-retry
                    onClick={handleRetryList}
                    className="min-h-11"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    <span>{copy.retry}</span>
                  </Button>
                ) : null}
                {hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    shape="pill"
                    data-booking-error-reset
                    onClick={resetFilters}
                    className="min-h-11"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    <span>{copy.filters.reset}</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : activeData.status === "loading" ? (
            <div
              aria-busy="true"
              data-account-bookings-refetching
              className="space-y-2 p-4 sm:p-5"
            >
              <p role="status" className="sr-only">
                {copy.loading}
              </p>
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : noBookings ? (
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
                bookings={bookings}
                labels={labels}
                locale={locale}
                captionId={captionId}
                onOpen={openDetails}
              />
              <BookingsMobileList
                bookings={bookings}
                labels={labels}
                locale={locale}
                onOpen={openDetails}
              />
              <BookingsPagination
                pagination={pagination}
                labels={copy.pagination}
                locale={locale}
                onPageChange={(nextPage) => setPage(nextPage)}
              />
            </>
          )}
        </Card>

        <BookingReceiptDialog
          open={selectedSummary !== null}
          summaryBooking={selectedSummary}
          detailState={detailState}
          labels={labels}
          locale={locale}
          cancelNotice={cancelNotice}
          onRequestCancel={openCancelDialog}
          onRetry={retryDetail}
          onClose={closeDetails}
        />

        <CancelBookingConfirmDialog
          open={cancelDialogOpen && selectedSummary !== null}
          reference={
            detailState.status === "ready"
              ? detailState.bundle.booking.reference
              : (selectedSummary?.reference ?? null)
          }
          pending={cancelPending}
          errorMessage={cancelDialogError}
          labels={labels.bookings.cancel}
          onConfirm={() => void confirmCancelBooking()}
          onClose={closeCancelDialog}
        />
      </div>

      {readyPrintDetail ? (
        <BookingPrintReceipt
          detail={readyPrintDetail}
          labels={labels}
          locale={locale}
        />
      ) : null}
    </>
  );
}
