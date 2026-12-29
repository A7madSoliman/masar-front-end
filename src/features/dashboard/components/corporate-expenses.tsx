"use client";

import { useId, type ReactNode } from "react";
import {
  ChevronDown,
  ReceiptText,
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
  useCorporateStatements,
  type ExpensesData,
} from "../hooks/use-corporate-statements";
import {
  fillTemplate,
  formatCount,
  formatStatementMonth,
} from "../model/format";
import {
  ExpensesHero,
  StatementsMobileList,
  StatementsTable,
} from "./expense-statements-list";
import { ExpensesRestrictedState } from "./expenses-restricted-state";
import { PaginationControls } from "./pagination-controls";
import { useCorporateWorkspace } from "./workspace-context";

type ExpensesLabels = AppMessages["dashboard"]["expenses"];

export type { ExpensesData };

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function ExpensesHeader({ labels }: { labels: ExpensesLabels }) {
  return (
    <div className="space-y-1">
      <h1 className="masar-heading-md text-foreground-strong">
        {labels.title}
      </h1>
      <p className="text-sm text-foreground-muted">{labels.description}</p>
    </div>
  );
}

function ExpensesEmptyState({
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
    <div
      data-expense-empty
      className="flex flex-col items-center gap-2 px-6 py-12 text-center"
    >
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link">
        {icon}
      </span>
      <p className="masar-heading-sm text-foreground-strong">{title}</p>
      <p className="max-w-md text-sm text-foreground-muted">{description}</p>
      {action}
    </div>
  );
}

function ExpensesLoading({ labels }: { labels: ExpensesLabels }) {
  return (
    <div className="space-y-5">
      <ExpensesHeader labels={labels} />
      <div aria-busy="true" className="space-y-5">
        <p role="status" className="sr-only">
          {labels.loading}
        </p>
        <Card
          surface="dark"
          padding="none"
          className="overflow-hidden rounded-[16px] border-2 border-workspace-gold"
        >
          <div className="space-y-4 p-5 sm:p-6">
            <Skeleton className="h-4 w-32 bg-white/10" />
            <Skeleton className="h-10 w-48 bg-white/10" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-8 w-28 rounded-[var(--radius-pill)] bg-white/10" />
              <Skeleton className="h-8 w-32 rounded-[var(--radius-pill)] bg-white/10" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-14 w-full bg-white/10" />
              <Skeleton className="h-14 w-full bg-white/10" />
            </div>
            <Skeleton className="h-4 w-full max-w-lg bg-white/10" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] bg-white/10 sm:w-40" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] bg-white/10 sm:w-40" />
            </div>
          </div>
        </Card>

        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-border/70 p-4 sm:p-5">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-6 w-10 rounded-[var(--radius-pill)]" />
          </div>
          <div className="space-y-3 p-4 sm:p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function AdminExpenses({
  labels,
  locale,
  data,
}: {
  labels: ExpensesLabels;
  locale: AppLocale;
  data?: ExpensesData;
}) {
  const {
    periodFilter,
    searchInput,
    setPage,
    handlePeriodChange,
    handleSearchChange,
    resetFilters,
    handleRetry,
    activeData,
    statements,
    availablePeriods,
    latestStatement,
    pagination,
    hasActiveFilters,
    hasLoadedOnce,
  } = useCorporateStatements({ data });

  const periodId = useId();
  const searchId = useId();
  const captionId = useId();

  if (activeData.status === "loading" && !hasLoadedOnce) {
    return <ExpensesLoading labels={labels} />;
  }

  if (activeData.status === "error" && !hasLoadedOnce) {
    return (
      <div className="space-y-5">
        <ExpensesHeader labels={labels} />
        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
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
                data-corporate-expenses-retry
                onClick={handleRetry}
                className="min-h-11"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>{labels.retry}</span>
              </Button>
            ) : null}
          </div>
        </Card>
      </div>
    );
  }

  const noStatements =
    activeData.status === "ready" &&
    pagination.total === 0 &&
    !hasActiveFilters &&
    availablePeriods.length === 0;
  const noMatches =
    activeData.status === "ready" &&
    pagination.total === 0 &&
    (hasActiveFilters || availablePeriods.length > 0);
  const showFilters =
    !noStatements || hasActiveFilters || activeData.status !== "ready";

  const periodOptions =
    periodFilter !== "all" && !availablePeriods.includes(periodFilter)
      ? [periodFilter, ...availablePeriods]
      : availablePeriods;

  const countLabel =
    activeData.status === "ready"
      ? fillTemplate(
          pagination.total === 1 ? labels.resultCountOne : labels.resultCount,
          { count: formatCount(pagination.total, locale) },
        )
      : labels.loading;

  return (
    <div data-corporate-expenses className="space-y-5">
      <ExpensesHeader labels={labels} />

      {latestStatement ? (
        <ExpensesHero
          statement={latestStatement}
          labels={labels}
          locale={locale}
        />
      ) : null}

      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="flex flex-col gap-4 border-b border-border/70 p-4 sm:p-5 xl:flex-row xl:items-end xl:justify-between xl:gap-x-4">
          <div className="flex min-h-11 flex-wrap items-center gap-2.5">
            <h2 className="masar-heading-sm text-foreground-strong">
              {labels.statementsTitle}
            </h2>
            <span
              data-statement-count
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
                  htmlFor={periodId}
                  className="block text-xs leading-[1.5] font-medium text-foreground-muted"
                >
                  {labels.filters.period}
                </label>
                <div className="relative">
                  <select
                    id={periodId}
                    data-expense-period
                    value={periodFilter}
                    onChange={(event) => handlePeriodChange(event.target.value)}
                    className={cn(
                      fieldControlVariants({
                        surface: "light",
                        shape: "pill",
                      }),
                      "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                    )}
                  >
                    <option value="all">{labels.filters.allPeriods}</option>
                    {periodOptions.map((month) => (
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

              <div className="w-full space-y-2 sm:min-w-[13rem] sm:flex-1 xl:w-[17rem] xl:flex-none">
                <label
                  htmlFor={searchId}
                  className="block text-xs leading-[1.5] font-medium text-foreground-muted"
                >
                  {labels.filters.search}
                </label>
                <Input
                  id={searchId}
                  data-expense-search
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

              {hasActiveFilters && statements.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  shape="pill"
                  data-expense-reset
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
                  data-corporate-expenses-retry
                  onClick={handleRetry}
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
                  data-expense-reset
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
            data-corporate-expenses-refetching
            className="space-y-2 p-4 sm:p-5"
          >
            <p role="status" className="sr-only">
              {labels.loading}
            </p>
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : noStatements ? (
          <ExpensesEmptyState
            icon={<ReceiptText aria-hidden="true" className="size-6" />}
            title={labels.emptyTitle}
            description={labels.emptyDescription}
          />
        ) : noMatches ? (
          <ExpensesEmptyState
            icon={<SearchX aria-hidden="true" className="size-6" />}
            title={labels.noMatchesTitle}
            description={labels.noMatchesDescription}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                shape="pill"
                data-expense-reset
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
            <StatementsTable
              statements={statements}
              labels={labels}
              locale={locale}
              captionId={captionId}
            />
            <StatementsMobileList
              statements={statements}
              labels={labels}
              locale={locale}
            />
            <PaginationControls
              pagination={pagination}
              labels={labels.pagination}
              locale={locale}
              onPageChange={setPage}
              marker="statements"
            />
          </>
        )}
      </Card>
    </div>
  );
}

/**
 * Admin-gated corporate expenses view. The corporate admin role is verified
 * synchronously before mounting `AdminExpenses` so non-admins issue zero
 * requests to `/api/v1/corporate/statements`.
 */
export function CorporateExpenses({
  labels,
  locale,
  data,
}: {
  labels: ExpensesLabels;
  locale: AppLocale;
  data?: ExpensesData;
}) {
  const { role } = useCorporateWorkspace();

  if (role !== "admin") {
    return <ExpensesRestrictedState labels={labels.restricted} />;
  }

  return <AdminExpenses labels={labels} locale={locale} data={data} />;
}
