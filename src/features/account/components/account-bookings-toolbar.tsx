"use client";

import { ChevronDown, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldControlVariants } from "@/components/ui/field-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MAX_ACCOUNT_SEARCH_LENGTH } from "@/lib/api/account";
import { cn } from "@/lib/utils";
import {
  PERSONAL_BOOKING_SORTS,
  PERSONAL_BOOKING_STATUS_FILTERS,
  type PersonalBookingSort,
  type PersonalBookingStatusFilter,
} from "../model/selectors";
import type { BookingReceiptLabels } from "./booking-receipt-dialog";

type AccountLabels = BookingReceiptLabels;

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

export function BookingsHeader({ labels }: { labels: AccountLabels }) {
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

export function BookingsFilterToolbar({
  labels,
  statusId,
  sortId,
  searchId,
  statusFilter,
  sort,
  searchInput,
  showReset,
  onStatusChange,
  onSortChange,
  onSearchChange,
  onReset,
}: {
  labels: AccountLabels;
  statusId: string;
  sortId: string;
  searchId: string;
  statusFilter: PersonalBookingStatusFilter;
  sort: PersonalBookingSort;
  searchInput: string;
  showReset: boolean;
  onStatusChange: (nextStatus: PersonalBookingStatusFilter) => void;
  onSortChange: (nextSort: PersonalBookingSort) => void;
  onSearchChange: (nextValue: string) => void;
  onReset: () => void;
}) {
  const copy = labels.bookings;

  return (
    <search
      aria-label={copy.filters.label}
      className="flex min-w-0 flex-1 flex-wrap items-end gap-3 xl:justify-end"
    >
      <div className="w-full space-y-2 sm:w-auto">
        <label
          htmlFor={statusId}
          className="block text-xs leading-[1.5] font-medium text-foreground-muted"
        >
          {copy.filters.status}
        </label>
        <div className="relative">
          <select
            id={statusId}
            data-booking-status-filter
            value={statusFilter}
            onChange={(event) =>
              onStatusChange(event.target.value as PersonalBookingStatusFilter)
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

      <div className="w-full space-y-2 sm:w-auto">
        <label
          htmlFor={sortId}
          className="block text-xs leading-[1.5] font-medium text-foreground-muted"
        >
          {copy.filters.sort}
        </label>
        <div className="relative">
          <select
            id={sortId}
            data-booking-sort-filter
            value={sort}
            onChange={(event) =>
              onSortChange(event.target.value as PersonalBookingSort)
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

      <div className="w-full space-y-2 sm:min-w-[14rem] sm:flex-1 xl:w-[19rem] xl:flex-none">
        <label
          htmlFor={searchId}
          className="block text-xs leading-[1.5] font-medium text-foreground-muted"
        >
          {copy.filters.search}
        </label>
        <Input
          id={searchId}
          data-booking-search
          type="search"
          maxLength={MAX_ACCOUNT_SEARCH_LENGTH}
          value={searchInput}
          onChange={(event) => onSearchChange(event.target.value)}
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

      {showReset ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-booking-reset
          onClick={onReset}
          className="min-h-12 w-full px-3 text-sm sm:w-auto"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          {copy.filters.reset}
        </Button>
      ) : null}
    </search>
  );
}

export function BookingsLoading({ labels }: { labels: AccountLabels }) {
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
