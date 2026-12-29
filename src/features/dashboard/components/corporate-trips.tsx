"use client";

import { useId, type ReactNode } from "react";
import {
  CarFront,
  ChevronDown,
  RotateCcw,
  Search,
  SearchX,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldControlVariants } from "@/components/ui/field-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MAX_CORPORATE_SEARCH_LENGTH } from "@/lib/api/corporate";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  useCorporateTrips,
  type TripsData,
} from "../hooks/use-corporate-trips";
import {
  fillTemplate,
  formatCount,
  formatStatementMonth,
} from "../model/format";
import { TRIP_STATUS_FILTERS, type TripStatusFilter } from "../model/selectors";
import { PaginationControls } from "./pagination-controls";
import { TripDetailDialog } from "./trip-detail-dialog";
import { TripsList } from "./trips-list";
import { useCorporateWorkspace } from "./workspace-context";

type TripsLabels = AppMessages["dashboard"]["trips"];

export type { TripsData };

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function TripsEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link">
        {icon}
      </span>
      <p className="masar-heading-sm text-foreground-strong">{title}</p>
      <p className="max-w-md text-sm text-foreground-muted">{description}</p>
      {action}
    </div>
  );
}

/**
 * Role-aware corporate trips list backed by server-side month, status, and
 * debounced search filtering plus pagination (`GET /api/v1/corporate/trips`)
 * and live detail loading (`GET /api/v1/corporate/trips/:reference`).
 * Filters and selections stay strictly in React memory (never URLs/Storage).
 */
export function CorporateTrips({
  labels,
  locale,
  data,
}: {
  labels: TripsLabels;
  locale: AppLocale;
  data?: TripsData;
}) {
  const { role } = useCorporateWorkspace();
  const {
    monthFilter,
    statusFilter,
    searchInput,
    setPage,
    handleMonthChange,
    handleStatusChange,
    handleSearchChange,
    resetFilters,
    handleRetryList,
    activeData,
    trips,
    availableMonths,
    pagination,
    hasActiveFilters,
    hasLoadedOnce,
    selectedSummary,
    detailState,
    openDetails,
    closeDetails,
    retryDetail,
  } = useCorporateTrips({ data });

  const monthId = useId();
  const statusId = useId();
  const searchId = useId();
  const captionId = useId();

  const title = role === "admin" ? labels.title : labels.employeeTitle;

  if (activeData.status === "loading" && !hasLoadedOnce) {
    return (
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border/70 p-4 sm:p-5">
          <h1 className="masar-heading-md text-foreground-strong">{title}</h1>
          <Skeleton className="h-6 w-10 rounded-[var(--radius-pill)]" />
        </div>
        <div aria-busy="true" className="space-y-4 p-4 sm:p-5">
          <p role="status" className="sr-only">
            {labels.loading}
          </p>
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-44" />
            <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-44" />
            <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-56" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (activeData.status === "error" && !hasLoadedOnce) {
    return (
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="border-b border-border/70 p-4 sm:p-5">
          <h1 className="masar-heading-md text-foreground-strong">{title}</h1>
        </div>
        <div className="space-y-4 p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
          {data === undefined ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              data-corporate-trips-retry
              onClick={handleRetryList}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>{labels.retry}</span>
            </Button>
          ) : null}
        </div>
      </Card>
    );
  }

  const noTrips =
    activeData.status === "ready" &&
    pagination.total === 0 &&
    !hasActiveFilters &&
    availableMonths.length === 0;
  const noMatches =
    activeData.status === "ready" &&
    pagination.total === 0 &&
    (hasActiveFilters || availableMonths.length > 0);
  const showFilters =
    !noTrips || hasActiveFilters || activeData.status !== "ready";

  const monthOptions =
    monthFilter !== "all" && !availableMonths.includes(monthFilter)
      ? [monthFilter, ...availableMonths]
      : availableMonths;

  const countLabel =
    activeData.status === "ready"
      ? fillTemplate(
          pagination.total === 1 ? labels.resultCountOne : labels.resultCount,
          { count: formatCount(pagination.total, locale) },
        )
      : labels.loading;

  return (
    <div data-corporate-trips className="space-y-5">
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="flex flex-col gap-4 border-b border-border/70 p-4 sm:p-5 xl:flex-row xl:items-end xl:justify-between xl:gap-x-4">
          <div className="flex min-h-11 flex-wrap items-center gap-2.5">
            <h1 className="masar-heading-md text-foreground-strong">{title}</h1>
            <span
              data-trip-count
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
              aria-label={labels.filters.label}
              className="flex min-w-0 flex-1 flex-wrap items-end gap-3 xl:justify-end"
            >
              <div className="w-full space-y-2 sm:w-auto">
                <label
                  htmlFor={monthId}
                  className="block text-xs leading-[1.5] font-medium text-foreground-muted"
                >
                  {labels.filters.month}
                </label>
                <div className="relative">
                  <select
                    id={monthId}
                    data-trip-month
                    value={monthFilter}
                    onChange={(event) => handleMonthChange(event.target.value)}
                    className={cn(
                      fieldControlVariants({
                        surface: "light",
                        shape: "pill",
                      }),
                      "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                    )}
                  >
                    <option value="all">{labels.filters.allMonths}</option>
                    {monthOptions.map((month) => (
                      <option key={month} value={month}>
                        {formatStatementMonth(locale, month)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
                  />
                </div>
              </div>

              <div className="w-full space-y-2 sm:w-auto">
                <label
                  htmlFor={statusId}
                  className="block text-xs leading-[1.5] font-medium text-foreground-muted"
                >
                  {labels.filters.status}
                </label>
                <div className="relative">
                  <select
                    id={statusId}
                    data-trip-status-filter
                    value={statusFilter}
                    onChange={(event) =>
                      handleStatusChange(event.target.value as TripStatusFilter)
                    }
                    className={cn(
                      fieldControlVariants({
                        surface: "light",
                        shape: "pill",
                      }),
                      "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                    )}
                  >
                    {TRIP_STATUS_FILTERS.map((status) => (
                      <option key={status} value={status}>
                        {status === "all"
                          ? labels.filters.allStatuses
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

              <div className="w-full space-y-2 sm:min-w-[13rem] sm:flex-1 xl:w-[15.5rem] xl:flex-none">
                <label
                  htmlFor={searchId}
                  className="block text-xs leading-[1.5] font-medium text-foreground-muted"
                >
                  {labels.filters.search}
                </label>
                <Input
                  id={searchId}
                  data-trip-search
                  type="search"
                  maxLength={MAX_CORPORATE_SEARCH_LENGTH}
                  value={searchInput}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder={labels.filters.searchPlaceholder}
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

              {hasActiveFilters && trips.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  shape="pill"
                  data-trip-reset
                  onClick={resetFilters}
                  className="min-h-12 w-full px-3 text-sm sm:w-auto"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  {labels.filters.reset}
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
              <AlertTitle>{labels.errorTitle}</AlertTitle>
              <AlertDescription>{labels.errorDescription}</AlertDescription>
            </Alert>
            <div className="flex flex-wrap items-center gap-2.5">
              {data === undefined ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  shape="pill"
                  data-corporate-trips-retry
                  onClick={handleRetryList}
                  className="min-h-11"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>{labels.retry}</span>
                </Button>
              ) : null}
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  shape="pill"
                  data-trip-reset
                  onClick={resetFilters}
                  className="min-h-11"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>{labels.filters.reset}</span>
                </Button>
              ) : null}
            </div>
          </div>
        ) : activeData.status === "loading" ? (
          <div
            aria-busy="true"
            data-corporate-trips-refetching
            className="space-y-2 p-4 sm:p-5"
          >
            <p role="status" className="sr-only">
              {labels.loading}
            </p>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : noTrips ? (
          <TripsEmptyState
            icon={<CarFront aria-hidden="true" className="size-6" />}
            title={labels.emptyTitle}
            description={labels.emptyDescription}
          />
        ) : noMatches ? (
          <TripsEmptyState
            icon={<SearchX aria-hidden="true" className="size-6" />}
            title={labels.noMatchesTitle}
            description={labels.noMatchesDescription}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                shape="pill"
                data-trip-reset
                onClick={resetFilters}
                className="mt-2 min-h-11"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                {labels.filters.reset}
              </Button>
            }
          />
        ) : (
          <>
            <TripsList
              trips={trips}
              labels={labels}
              locale={locale}
              onViewDetails={openDetails}
              captionId={captionId}
            />
            <PaginationControls
              pagination={pagination}
              labels={labels.pagination}
              locale={locale}
              onPageChange={setPage}
              marker="trips"
            />
          </>
        )}
      </Card>

      <TripDetailDialog
        open={selectedSummary !== null}
        summaryTrip={selectedSummary}
        detailState={detailState}
        labels={labels}
        locale={locale}
        onRetry={retryDetail}
        onClose={closeDetails}
      />
    </div>
  );
}
