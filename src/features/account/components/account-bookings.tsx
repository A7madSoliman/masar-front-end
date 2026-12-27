"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { formatUsdFromCents } from "@/features/booking";
import {
  getAccountBookingDetail,
  listAccountBookings,
  MAX_ACCOUNT_SEARCH_LENGTH,
} from "@/lib/api/account";
import { useRouter } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  fillTemplate,
  formatCount,
  formatTripDateTime,
} from "@/lib/format-workspace";
import {
  adaptBookingDetailResponse,
  adaptPersonalBooking,
  isAbortError,
  isUnauthorizedApiError,
} from "../model/account-api-adapter";
import {
  DEFAULT_PERSONAL_BOOKING_FILTERS,
  hasActivePersonalBookingFilters,
  PERSONAL_BOOKING_SORTS,
  PERSONAL_BOOKING_STATUS_FILTERS,
  type PersonalBookingFilters,
  type PersonalBookingSort,
  type PersonalBookingStatusFilter,
} from "../model/selectors";
import type {
  AccountPagination,
  PersonalBooking,
  PersonalBookingDetailBundle,
} from "../model/types";
import { AccountEmptyState } from "./account-empty-state";
import { AccountBookingStatusBadge } from "./account-status-badge";
import { BookingPrintReceipt } from "./booking-print-receipt";
import {
  BookingReceiptDialog,
  type BookingDetailLoadState,
  type BookingReceiptLabels,
} from "./booking-receipt-dialog";

type AccountLabels = BookingReceiptLabels;

export type AccountBookingsData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      bookings: readonly PersonalBooking[];
      pagination: AccountPagination;
    };

const PAGE_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 300;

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

function BookingsMobileList({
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

function BookingsPagination({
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

function buildFallbackBundle(
  booking: PersonalBooking,
): PersonalBookingDetailBundle {
  return {
    booking: {
      ...booking,
      payment: null,
    },
    receipt: null,
  };
}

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
  const session = useOptionalAuthSession();
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<PersonalBookingStatusFilter>(
    DEFAULT_PERSONAL_BOOKING_FILTERS.status,
  );
  const [sort, setSort] = useState<PersonalBookingSort>(
    DEFAULT_PERSONAL_BOOKING_FILTERS.sort,
  );
  const [searchInput, setSearchInput] = useState(
    DEFAULT_PERSONAL_BOOKING_FILTERS.query,
  );
  const [debouncedQuery, setDebouncedQuery] = useState(
    DEFAULT_PERSONAL_BOOKING_FILTERS.query,
  );
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [liveData, setLiveData] = useState<AccountBookingsData>({
    status: "loading",
  });
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [selectedSummary, setSelectedSummary] =
    useState<PersonalBooking | null>(null);
  const [detailState, setDetailState] = useState<BookingDetailLoadState>({
    status: "idle",
  });
  const [detailNonce, setDetailNonce] = useState(0);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const sessionRef = useRef(session);

  const statusId = useId();
  const sortId = useId();
  const searchId = useId();
  const captionId = useId();
  const copy = labels.bookings;

  const clearSearchTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearSearchTimer();
    };
  }, [clearSearchTimer]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const handleUnauthorized = useCallback(
    (expectedUserId: string | null) => {
      if (!isMountedRef.current) {
        return;
      }
      const latestSession = sessionRef.current;
      if (latestSession) {
        if (latestSession.status !== "authenticated") {
          return;
        }
        if (
          expectedUserId !== null &&
          latestSession.user?.id !== expectedUserId
        ) {
          return;
        }
        if (expectedUserId !== null && latestSession.clearSessionIfMatches) {
          if (!latestSession.clearSessionIfMatches(expectedUserId)) {
            return;
          }
        } else {
          latestSession.setAuthenticatedUser(null);
        }
      }
      router.replace("/login");
    },
    [router],
  );

  const handleSearchChange = useCallback(
    (nextValue: string) => {
      const clampedValue = nextValue.slice(0, MAX_ACCOUNT_SEARCH_LENGTH);
      setSearchInput(clampedValue);
      clearSearchTimer();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        setDebouncedQuery(clampedValue);
        setPage(1);
      }, SEARCH_DEBOUNCE_MS);
    },
    [clearSearchTimer],
  );

  const handleStatusChange = useCallback(
    (nextStatus: PersonalBookingStatusFilter) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setStatusFilter(nextStatus);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const handleSortChange = useCallback(
    (nextSort: PersonalBookingSort) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setSort(nextSort);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const resetFilters = useCallback(() => {
    clearSearchTimer();
    setStatusFilter(DEFAULT_PERSONAL_BOOKING_FILTERS.status);
    setSort(DEFAULT_PERSONAL_BOOKING_FILTERS.sort);
    setSearchInput(DEFAULT_PERSONAL_BOOKING_FILTERS.query);
    setDebouncedQuery(DEFAULT_PERSONAL_BOOKING_FILTERS.query);
    setPage(1);
  }, [clearSearchTimer]);

  const handleRetryList = useCallback(() => {
    setLiveData({ status: "loading" });
    setReloadNonce((current) => current + 1);
  }, []);

  const openDetails = useCallback(
    (booking: PersonalBooking) => {
      setSelectedSummary(booking);
      if (data !== undefined) {
        setDetailState({
          status: "ready",
          bundle: buildFallbackBundle(booking),
        });
        return;
      }
      setDetailState({ status: "loading", reference: booking.reference });
    },
    [data],
  );

  const closeDetails = useCallback(() => {
    setSelectedSummary(null);
    setDetailState({ status: "idle" });
  }, []);

  const retryDetail = useCallback(() => {
    if (!selectedSummary) {
      return;
    }
    setDetailState({ status: "loading", reference: selectedSummary.reference });
    setDetailNonce((current) => current + 1);
  }, [selectedSummary]);

  useEffect(() => {
    if (data !== undefined) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();
    listAccountBookings(
      {
        page,
        limit: PAGE_LIMIT,
        status: statusFilter,
        search: debouncedQuery,
        sort,
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted || !isMountedRef.current) {
          return;
        }
        const latestSession = sessionRef.current;
        if (
          latestSession &&
          (latestSession.status !== "authenticated" ||
            (requestUserId !== null &&
              latestSession.user?.id !== requestUserId))
        ) {
          return;
        }
        setLiveData({
          status: "ready",
          bookings: response.bookings.map(adaptPersonalBooking),
          pagination: response.pagination,
        });
        setHasLoadedOnce(true);
      })
      .catch((error) => {
        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          isAbortError(error)
        ) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized(requestUserId);
          return;
        }
        setLiveData({ status: "error" });
        setHasLoadedOnce(true);
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    page,
    statusFilter,
    debouncedQuery,
    sort,
    reloadNonce,
    handleUnauthorized,
  ]);

  useEffect(() => {
    if (data !== undefined || !selectedSummary) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const reference = selectedSummary.reference;
    const controller = new AbortController();
    getAccountBookingDetail(reference, controller.signal)
      .then((response) => {
        if (controller.signal.aborted || !isMountedRef.current) {
          return;
        }
        const latestSession = sessionRef.current;
        if (
          latestSession &&
          (latestSession.status !== "authenticated" ||
            (requestUserId !== null &&
              latestSession.user?.id !== requestUserId))
        ) {
          return;
        }
        setDetailState({
          status: "ready",
          bundle: adaptBookingDetailResponse(response),
        });
      })
      .catch((error) => {
        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          isAbortError(error)
        ) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized(requestUserId);
          return;
        }
        setDetailState({ status: "error", reference });
      });

    return () => {
      controller.abort();
    };
  }, [data, selectedSummary, detailNonce, handleUnauthorized]);

  const activeData = data ?? liveData;
  const activeFilters: PersonalBookingFilters = {
    status: statusFilter,
    query: searchInput,
    sort,
  };
  const hasActiveFilters = hasActivePersonalBookingFilters(activeFilters);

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

  const bookings = activeData.status === "ready" ? activeData.bookings : [];
  const pagination: AccountPagination =
    activeData.status === "ready"
      ? activeData.pagination
      : { page, limit: PAGE_LIMIT, total: 0, totalPages: 0 };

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
                      value={statusFilter}
                      onChange={(event) =>
                        handleStatusChange(
                          event.target.value as PersonalBookingStatusFilter,
                        )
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

                <div className="w-full space-y-1 sm:w-auto">
                  <label
                    htmlFor={sortId}
                    className="block text-xs font-medium text-foreground-muted"
                  >
                    {copy.filters.sort}
                  </label>
                  <div className="relative">
                    <select
                      id={sortId}
                      data-booking-sort-filter
                      value={sort}
                      onChange={(event) =>
                        handleSortChange(
                          event.target.value as PersonalBookingSort,
                        )
                      }
                      className={cn(
                        fieldControlVariants({
                          surface: "light",
                          shape: "pill",
                        }),
                        "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                      )}
                    >
                      {PERSONAL_BOOKING_SORTS.map((sortKey) => (
                        <option key={sortKey} value={sortKey}>
                          {copy.filters.sortOptions[sortKey]}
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
                    maxLength={MAX_ACCOUNT_SEARCH_LENGTH}
                    value={searchInput}
                    onChange={(event) => handleSearchChange(event.target.value)}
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

                {hasActiveFilters && bookings.length > 0 ? (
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
          onRetry={retryDetail}
          onClose={closeDetails}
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
