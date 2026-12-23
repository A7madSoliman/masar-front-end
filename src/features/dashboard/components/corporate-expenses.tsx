"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
import type { Route } from "next";
import {
  ArrowRight,
  CarFront,
  ChevronDown,
  Eye,
  Info,
  ReceiptText,
  RotateCcw,
  Search,
  SearchX,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { fieldControlVariants } from "@/components/ui/field-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { formatIllustrativeUsd } from "@/features/booking";
import {
  fillTemplate,
  formatCount,
  formatStatementMonth,
  formatStatementPeriodRange,
} from "../model/format";
import { TRIPS } from "../model/fixtures";
import {
  DEFAULT_EXPENSE_STATEMENT_FILTERS,
  filterExpenseStatements,
  getExpenseStatements,
  hasActiveExpenseStatementFilters,
  type ExpenseStatementFilters,
} from "../model/selectors";
import type { CorporateTrip, ExpenseStatement } from "../model/types";
import { ExpensesRestrictedState } from "./expenses-restricted-state";
import { PaidOnlineBadge, StatementCycleBadge } from "./statement-badges";
import { StatementSummaryEmblem } from "./statement-summary-emblem";
import { useWorkspaceRole } from "./workspace-role-context";

type ExpensesLabels = AppMessages["dashboard"]["expenses"];

export type ExpensesData =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; trips: readonly CorporateTrip[] };

export const DEFAULT_EXPENSES_DATA: ExpensesData = {
  status: "ready",
  trips: TRIPS,
};

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function statementHref(statement: ExpenseStatement): Route {
  return `/dashboard/expenses/${statement.id}` as Route;
}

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

function ExpensesHero({
  statement,
  labels,
  locale,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  const cancelledFareUsd = statement.trips
    .filter((trip) => trip.status === "cancelled")
    .reduce((sum, trip) => sum + trip.fareUsd, 0);
  const cancelledAmount = formatIllustrativeUsd(cancelledFareUsd, locale);

  return (
    <Card
      surface="dark"
      padding="none"
      data-expense-hero
      className="relative overflow-hidden rounded-[16px] border-2 border-workspace-gold bg-[linear-gradient(160deg,var(--color-workspace-kpi-start)_0%,var(--color-workspace-kpi-end)_100%)] text-white shadow-[var(--shadow-gold-glow)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 -top-24 size-72 rounded-full bg-brand-secondary/20 blur-3xl"
      />

      <div className="relative space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-xs font-medium tracking-[0.16em] text-workspace-gold-soft uppercase">
              {labels.hero.latest}
            </p>
            <div>
              <p className="text-sm font-medium text-white/75">
                {labels.hero.paidSpend}
              </p>
              <p className="mt-1 text-3xl font-semibold text-white tabular-nums sm:text-4xl">
                <bdi dir="ltr" data-expense-paid-spend>
                  {formatIllustrativeUsd(statement.totalPaidUsd, locale)}
                </bdi>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PaidOnlineBadge labels={labels.paymentStatus} surface="dark" />
              <StatementCycleBadge
                cycle={statement.cycle}
                labels={labels.cycle}
                surface="dark"
              />
            </div>
          </div>

          <StatementSummaryEmblem className="size-24 shrink-0 sm:size-32 lg:size-40" />
        </div>

        <dl className="grid gap-3 rounded-[12px] border border-white/10 bg-white/5 p-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-white/65">
              {labels.hero.statementId}
            </dt>
            <dd className="mt-1 text-sm font-semibold tracking-wide text-white">
              <bdi dir="ltr" data-expense-statement-id>
                {statement.id}
              </bdi>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-medium text-white/65">
              {labels.hero.period}
            </dt>
            <dd className="mt-1 text-sm font-medium text-white">
              {formatStatementPeriodRange(locale, statement.month)}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-white/75">
            <Info
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0 text-workspace-gold-soft"
            />
            <span>{labels.hero.prepaidNote}</span>
          </p>
          {statement.cancelledCount > 0 ? (
            <p
              data-expense-gross-note
              className="flex items-start gap-2 text-xs leading-relaxed text-white/75"
            >
              <Info
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-workspace-gold-soft"
              />
              <span>
                {fillTemplate(labels.hero.grossNote, {
                  amount: cancelledAmount,
                  count: formatCount(statement.cancelledCount, locale),
                })}
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
          <Link
            href={statementHref(statement)}
            className={cn(
              buttonVariants({ variant: "primary", size: "md", shape: "pill" }),
              "min-h-12 w-full sm:w-auto",
            )}
          >
            <span>{labels.hero.viewStatement}</span>
            <DirectionalIcon icon={ArrowRight} className="size-4" />
          </Link>
          <Link
            href="/dashboard/trips"
            className={cn(
              buttonVariants({ variant: "outline", size: "md", shape: "pill" }),
              "min-h-12 w-full sm:w-auto",
            )}
          >
            <CarFront aria-hidden="true" className="size-4" />
            <span>{labels.hero.viewAllTrips}</span>
          </Link>
        </div>
      </div>
    </Card>
  );
}

function StatementsTable({
  statements,
  labels,
  locale,
  captionId,
}: {
  statements: readonly ExpenseStatement[];
  labels: ExpensesLabels;
  locale: AppLocale;
  captionId: string;
}) {
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="hidden overflow-x-auto overscroll-contain md:block"
    >
      <table className="w-full min-w-[46rem] border-collapse text-start text-sm">
        <caption id={captionId} className="sr-only">
          {labels.table.caption}
        </caption>
        <thead>
          <tr className="bg-surface-field text-foreground-muted">
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.id}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.period}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.trips}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-end text-xs font-medium whitespace-nowrap"
            >
              {labels.table.totalPaid}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.status}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-end text-xs font-medium whitespace-nowrap"
            >
              {labels.table.action}
            </th>
          </tr>
        </thead>
        <tbody>
          {statements.map((statement) => (
            <tr
              key={statement.id}
              data-statement-row={`${statement.id}`}
              className="border-t border-border/70 align-middle"
            >
              <td className="px-4 py-3">
                <bdi
                  dir="ltr"
                  className="inline-block text-xs font-semibold tracking-wide text-foreground whitespace-nowrap"
                >
                  {statement.id}
                </bdi>
              </td>
              <td
                data-statement-period
                className="px-4 py-3 text-sm text-foreground"
              >
                {formatStatementPeriodRange(locale, statement.month)}
              </td>
              <td className="px-4 py-3">
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCount(statement.tripCount, locale)}
                </span>
                {statement.cancelledCount > 0 ? (
                  <span className="mt-0.5 block text-xs text-foreground-muted">
                    {fillTemplate(labels.table.cancelledIncluded, {
                      count: formatCount(statement.cancelledCount, locale),
                    })}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-3 text-end font-semibold text-foreground whitespace-nowrap tabular-nums">
                <bdi dir="ltr">
                  {formatIllustrativeUsd(statement.totalPaidUsd, locale)}
                </bdi>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatementCycleBadge
                    cycle={statement.cycle}
                    labels={labels.cycle}
                  />
                  <PaidOnlineBadge labels={labels.paymentStatus} />
                </div>
              </td>
              <td className="px-4 py-3 text-end">
                <Link
                  href={statementHref(statement)}
                  aria-label={fillTemplate(labels.table.viewStatementFor, {
                    id: statement.id,
                  })}
                  className={cn(
                    buttonVariants({
                      variant: "outline",
                      size: "sm",
                      shape: "pill",
                    }),
                    "min-h-11 px-3 text-xs",
                  )}
                >
                  <Eye aria-hidden="true" className="size-3.5" />
                  <span>{labels.table.viewStatement}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatementsMobileList({
  statements,
  labels,
  locale,
}: {
  statements: readonly ExpenseStatement[];
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  return (
    <ul aria-label={labels.table.caption} className="md:hidden">
      {statements.map((statement) => (
        <li
          key={statement.id}
          data-statement-card
          className="min-w-0 space-y-3 border-t border-border/70 p-4 first:border-t-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground-muted">
                {labels.table.id}
              </p>
              <bdi
                dir="ltr"
                className="mt-0.5 block text-sm font-semibold tracking-wide text-foreground"
              >
                {statement.id}
              </bdi>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatementCycleBadge
                cycle={statement.cycle}
                labels={labels.cycle}
              />
              <PaidOnlineBadge labels={labels.paymentStatus} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2 min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.table.period}
              </dt>
              <dd className="mt-0.5 text-foreground">
                {formatStatementPeriodRange(locale, statement.month)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.table.trips}
              </dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {formatCount(statement.tripCount, locale)}
                {statement.cancelledCount > 0 ? (
                  <span className="mt-0.5 block text-xs font-normal text-foreground-muted">
                    {fillTemplate(labels.table.cancelledIncluded, {
                      count: formatCount(statement.cancelledCount, locale),
                    })}
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="min-w-0 text-end">
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.table.totalPaid}
              </dt>
              <dd className="mt-0.5 font-semibold text-foreground whitespace-nowrap tabular-nums">
                <bdi dir="ltr">
                  {formatIllustrativeUsd(statement.totalPaidUsd, locale)}
                </bdi>
              </dd>
            </div>
          </dl>

          <Link
            href={statementHref(statement)}
            aria-label={fillTemplate(labels.table.viewStatementFor, {
              id: statement.id,
            })}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm", shape: "pill" }),
              "min-h-11 w-full px-4 text-sm",
            )}
          >
            <Eye aria-hidden="true" className="size-4" />
            <span>{labels.table.viewStatement}</span>
          </Link>
        </li>
      ))}
    </ul>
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
  data: ExpensesData;
}) {
  const [filters, setFilters] = useState<ExpenseStatementFilters>(
    DEFAULT_EXPENSE_STATEMENT_FILTERS,
  );
  const periodId = useId();
  const searchId = useId();
  const captionId = useId();

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_EXPENSE_STATEMENT_FILTERS);
  }, []);
  const updateFilters = (patch: Partial<ExpenseStatementFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  if (data.status === "loading") {
    return <ExpensesLoading labels={labels} />;
  }

  if (data.status === "error") {
    return (
      <div className="space-y-5">
        <ExpensesHeader labels={labels} />
        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
          <div className="p-4 sm:p-5">
            <Alert variant="danger" surface="light">
              <AlertTitle>{labels.errorTitle}</AlertTitle>
              <AlertDescription>{labels.errorDescription}</AlertDescription>
            </Alert>
          </div>
        </Card>
      </div>
    );
  }

  const statements = getExpenseStatements(data.trips);
  const filteredStatements = filterExpenseStatements(
    filters,
    statements,
    locale,
  );
  const periods = [...new Set(statements.map((statement) => statement.month))];
  const latestStatement = statements[0] ?? null;
  const noStatements = statements.length === 0;
  const noMatches = !noStatements && filteredStatements.length === 0;
  const hasActiveFilters = hasActiveExpenseStatementFilters(filters);
  const countLabel = fillTemplate(
    filteredStatements.length === 1
      ? labels.resultCountOne
      : labels.resultCount,
    {
      count: formatCount(filteredStatements.length, locale),
    },
  );

  return (
    <div className="space-y-5">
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
              {formatCount(filteredStatements.length, locale)}
            </span>
          </div>

          {!noStatements ? (
            <search
              aria-label={labels.filters.label}
              className="flex min-w-0 flex-1 flex-wrap items-end gap-3 xl:justify-end"
            >
              <div className="w-full space-y-1 sm:w-auto">
                <label
                  htmlFor={periodId}
                  className="block text-xs font-medium text-foreground-muted"
                >
                  {labels.filters.period}
                </label>
                <div className="relative">
                  <select
                    id={periodId}
                    data-expense-period
                    value={filters.period}
                    onChange={(event) =>
                      updateFilters({ period: event.target.value })
                    }
                    className={cn(
                      fieldControlVariants({
                        surface: "light",
                        shape: "pill",
                      }),
                      "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                    )}
                  >
                    <option value="all">{labels.filters.allPeriods}</option>
                    {periods.map((month) => (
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

              <div className="w-full space-y-1 sm:min-w-[13rem] sm:flex-1 xl:w-[17rem] xl:flex-none">
                <label
                  htmlFor={searchId}
                  className="block text-xs font-medium text-foreground-muted"
                >
                  {labels.filters.search}
                </label>
                <Input
                  id={searchId}
                  data-expense-search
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

              {hasActiveFilters && filteredStatements.length > 0 ? (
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

        {noStatements ? (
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
              statements={filteredStatements}
              labels={labels}
              locale={locale}
              captionId={captionId}
            />
            <StatementsMobileList
              statements={filteredStatements}
              labels={labels}
              locale={locale}
            />
          </>
        )}
      </Card>

      <p className="text-xs text-foreground-subtle">{labels.simulationNote}</p>
    </div>
  );
}

/**
 * Admin-gated corporate expenses view. The simulated role is checked before
 * any statements, totals or trips are derived; statements are grouped purely
 * from the existing trip fixtures. Filter state stays in memory only.
 */
export function CorporateExpenses({
  labels,
  locale,
  data = DEFAULT_EXPENSES_DATA,
}: {
  labels: ExpensesLabels;
  locale: AppLocale;
  data?: ExpensesData;
}) {
  const { role } = useWorkspaceRole();

  if (role !== "admin") {
    return <ExpensesRestrictedState labels={labels.restricted} />;
  }

  return <AdminExpenses labels={labels} locale={locale} data={data} />;
}
