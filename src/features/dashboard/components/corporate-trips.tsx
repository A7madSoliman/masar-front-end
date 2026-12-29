"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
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
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  fillTemplate,
  formatCount,
  formatStatementMonth,
} from "../model/format";
import { TRIPS } from "../model/fixtures";
import {
  BOOKING_MONTHS,
  DEFAULT_TRIP_FILTERS,
  TRIP_STATUS_FILTERS,
  filterTrips,
  hasActiveTripFilters,
  roleScopedTrips,
  type TripFilters,
} from "../model/selectors";
import type { CorporateTrip } from "../model/types";
import { TripDetailDialog } from "./trip-detail-dialog";
import { TripsList } from "./trips-list";
import { useCorporateWorkspace } from "./workspace-context";

type TripsLabels = AppMessages["dashboard"]["trips"];

export type TripsData =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; trips: readonly CorporateTrip[] };

export const DEFAULT_TRIPS_DATA: TripsData = {
  status: "ready",
  trips: TRIPS,
};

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
 * Role-aware corporate trips list with in-memory month, status and search
 * filters plus an accessible slide-over detail dialog. No filter text or
 * selected trip is serialized into URLs or Web Storage.
 */
export function CorporateTrips({
  labels,
  locale,
  data = DEFAULT_TRIPS_DATA,
}: {
  labels: TripsLabels;
  locale: AppLocale;
  data?: TripsData;
}) {
  const { role: workspaceRole } = useCorporateWorkspace();
  const role = workspaceRole ?? "employee";
  const [filters, setFilters] = useState<TripFilters>(DEFAULT_TRIP_FILTERS);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const monthId = useId();
  const statusId = useId();
  const searchId = useId();
  const captionId = useId();

  const roleTrips =
    data.status === "ready" ? roleScopedTrips(role, data.trips) : [];
  const trips =
    data.status === "ready" ? filterTrips(role, filters, data.trips) : [];
  const selectedTrip = selectedTripId
    ? (trips.find((trip) => trip.id === selectedTripId) ?? null)
    : null;

  // When role or filters remove the selected trip from the authorized visible
  // list, `selectedTrip` becomes null; the dialog closes itself and its native
  // close event clears the stored selection immediately.
  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_TRIP_FILTERS);
  }, []);
  const closeDetails = useCallback(() => {
    setSelectedTripId(null);
  }, []);
  const updateFilters = (patch: Partial<TripFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  const title = role === "admin" ? labels.title : labels.employeeTitle;

  if (data.status === "loading") {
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

  if (data.status === "error") {
    return (
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="border-b border-border/70 p-4 sm:p-5">
          <h1 className="masar-heading-md text-foreground-strong">{title}</h1>
        </div>
        <div className="p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
        </div>
      </Card>
    );
  }

  const noTrips = roleTrips.length === 0;
  const noMatches = !noTrips && trips.length === 0;
  const hasActiveFilters = hasActiveTripFilters(filters);
  const countLabel = fillTemplate(
    trips.length === 1 ? labels.resultCountOne : labels.resultCount,
    {
      count: formatCount(trips.length, locale),
    },
  );

  return (
    <div className="space-y-5">
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="flex flex-col gap-4 border-b border-border/70 p-4 sm:p-5 xl:flex-row xl:items-end xl:justify-between xl:gap-x-4">
          <div className="flex min-h-11 flex-wrap items-center gap-2.5">
            <h1 className="masar-heading-md text-foreground-strong">{title}</h1>
            <span
              data-trip-count
              aria-label={countLabel}
              className="inline-flex min-h-6 items-center justify-center rounded-[var(--radius-pill)] bg-brand-soft px-2.5 text-sm font-semibold tabular-nums text-brand-link"
            >
              {formatCount(trips.length, locale)}
            </span>
          </div>

          {!noTrips ? (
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
                    value={filters.month}
                    onChange={(event) =>
                      updateFilters({
                        month: event.target.value as TripFilters["month"],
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
                    {BOOKING_MONTHS.map((month) => (
                      <option key={month} value={month}>
                        {formatStatementMonth(locale, month)}
                      </option>
                    ))}
                    <option value="all">{labels.filters.allMonths}</option>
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
                    value={filters.status}
                    onChange={(event) =>
                      updateFilters({
                        status: event.target.value as TripFilters["status"],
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
                  value={filters.query}
                  onChange={(event) =>
                    updateFilters({ query: event.target.value })
                  }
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

        {noTrips ? (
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
          <TripsList
            trips={trips}
            labels={labels}
            locale={locale}
            onViewDetails={setSelectedTripId}
            captionId={captionId}
          />
        )}
      </Card>

      <p className="text-xs text-foreground-subtle">{labels.simulationNote}</p>

      <TripDetailDialog
        trip={selectedTrip}
        labels={labels}
        locale={locale}
        onClose={closeDetails}
      />
    </div>
  );
}
