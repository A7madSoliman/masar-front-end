import type { Route } from "next";
import { ArrowRight, CarFront, Eye, Info } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { formatUsdFromCents } from "@/features/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  fillTemplate,
  formatCount,
  formatStatementPeriodRange,
} from "../model/format";
import type { ExpenseStatementSummary } from "../model/types";
import { renderStatementAmountNote } from "./statement-amount-note";
import { PaidOnlineBadge, StatementCycleBadge } from "./statement-badges";
import { StatementSummaryEmblem } from "./statement-summary-emblem";

type ExpensesLabels = AppMessages["dashboard"]["expenses"];

function statementHref(statement: ExpenseStatementSummary): Route {
  return `/dashboard/expenses/${statement.id}` as Route;
}

export function ExpensesHero({
  statement,
  labels,
  locale,
}: {
  statement: ExpenseStatementSummary;
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  const cancelledAmount = formatUsdFromCents(
    statement.cancelledFareCents,
    locale,
    statement.currency,
  );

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
                  {formatUsdFromCents(
                    statement.totalPaidCents,
                    locale,
                    statement.currency,
                  )}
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
                {renderStatementAmountNote(
                  labels.hero.grossNote,
                  cancelledAmount,
                  formatCount(statement.cancelledCount, locale),
                )}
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

export function StatementsTable({
  statements,
  labels,
  locale,
  captionId,
}: {
  statements: readonly ExpenseStatementSummary[];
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
                  className="inline-block text-xs font-semibold tracking-wide whitespace-nowrap text-foreground"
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
              <td className="px-4 py-3 text-end font-semibold whitespace-nowrap text-foreground tabular-nums">
                <bdi dir="ltr">
                  {formatUsdFromCents(
                    statement.totalPaidCents,
                    locale,
                    statement.currency,
                  )}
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

export function StatementsMobileList({
  statements,
  labels,
  locale,
}: {
  statements: readonly ExpenseStatementSummary[];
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
              <dd className="mt-0.5 font-semibold whitespace-nowrap text-foreground tabular-nums">
                <bdi dir="ltr">
                  {formatUsdFromCents(
                    statement.totalPaidCents,
                    locale,
                    statement.currency,
                  )}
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
