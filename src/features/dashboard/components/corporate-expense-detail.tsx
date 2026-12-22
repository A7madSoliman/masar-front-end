"use client";

import { useId } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FileQuestion,
  Info,
  Printer,
  ReceiptText,
} from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { formatIllustrativeUsd } from "@/features/booking";
import {
  fillTemplate,
  formatCount,
  formatStatementDate,
  formatStatementPeriodRange,
} from "../model/format";
import { ORGANIZATION } from "../model/fixtures";
import { findExpenseStatementById } from "../model/selectors";
import type { CorporateTrip, ExpenseStatement } from "../model/types";
import { ExpensesRestrictedState } from "./expenses-restricted-state";
import { PaidOnlineBadge, StatementCycleBadge } from "./statement-badges";
import { TripStatusBadge } from "./trip-status-badge";
import { useWorkspaceRole } from "./workspace-role-context";

type ExpensesLabels = AppMessages["dashboard"]["expenses"];

export type ExpenseDetailData =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; statement: ExpenseStatement | null };

export interface CorporateExpenseDetailProps {
  id: string;
  labels: ExpensesLabels;
  locale: AppLocale;
  data?: ExpenseDetailData;
}

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

const TABLE_CELL_CLASS_NAME = "px-3 py-3 align-top print:px-1 print:py-1";

function DetailHeader({
  labels,
  locale,
  statement,
}: {
  labels: ExpensesLabels;
  locale: AppLocale;
  statement?: ExpenseStatement | null;
}) {
  return (
    <div className="flex flex-col gap-4 print:hidden lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-2">
        <nav
          aria-label={labels.detail.breadcrumbLabel}
          className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground-muted"
        >
          <Link
            href="/dashboard/expenses"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-xs)] px-1 text-brand-link transition-colors hover:underline"
          >
            <ReceiptText aria-hidden="true" className="size-3.5" />
            <span>{labels.title}</span>
          </Link>
          <DirectionalIcon
            icon={ChevronRight}
            className="size-3.5 text-foreground-subtle"
          />
          <span aria-current="page" className="text-foreground">
            {labels.detail.breadcrumbCurrent}
          </span>
        </nav>

        <div className="space-y-1">
          <h1 className="masar-heading-md text-foreground-strong">
            {labels.detail.title}
          </h1>
          {statement ? (
            <p className="text-sm text-foreground-muted">
              <bdi dir="ltr" className="font-medium text-foreground">
                {statement.id}
              </bdi>
              <span aria-hidden="true"> · </span>
              <span>{formatStatementPeriodRange(locale, statement.month)}</span>
            </p>
          ) : null}
        </div>
      </div>

      {statement ? (
        <div className="flex flex-col gap-2 sm:items-end">
          <Button
            type="button"
            size="md"
            shape="pill"
            data-statement-print
            onClick={() => window.print()}
            className="min-h-12 w-full sm:w-auto"
          >
            <Printer aria-hidden="true" className="size-4" />
            <span>{labels.detail.print}</span>
          </Button>
          <p className="max-w-xs text-xs leading-relaxed text-foreground-muted sm:text-end">
            {labels.detail.printHint}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function PrintLetterhead({
  statement,
  labels,
  locale,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  return (
    <div
      data-expense-letterhead
      className="hidden items-start justify-between gap-6 border-b border-black/25 pb-4 print:flex"
    >
      <div className="flex min-w-0 items-start gap-4">
        <BrandMark
          brand={labels.detail.letterhead.brand}
          variant="header"
          className="[&>span]:text-brand-link"
        />
        <div className="min-w-0 space-y-1">
          <p className="font-display text-lg font-semibold text-foreground-strong">
            {labels.detail.letterhead.title}
          </p>
          <p className="text-sm font-medium text-foreground">
            <bdi dir="ltr">{statement.id}</bdi>
            <span aria-hidden="true"> · </span>
            <span>{formatStatementPeriodRange(locale, statement.month)}</span>
          </p>
        </div>
      </div>
      <p className="shrink-0 rounded-[var(--radius-pill)] border border-black/30 px-3 py-1 text-xs font-semibold text-foreground">
        {labels.detail.letterhead.notice}
      </p>
    </div>
  );
}

function MetadataCard({
  statement,
  labels,
  locale,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  return (
    <Card
      surface="light"
      padding="none"
      data-statement-metadata
      className={CARD_CLASS_NAME}
    >
      <div className="grid md:grid-cols-3">
        <section className="space-y-3 border-t border-border/70 p-4 first:border-t-0 sm:p-5 md:border-t-0 md:border-s md:first:border-s-0">
          <h2 className="text-xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
            {labels.detail.organization.heading}
          </h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.organization.name}
              </dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {ORGANIZATION.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.organization.market}
              </dt>
              <dd className="mt-0.5 text-foreground">
                {labels.detail.organization.marketValue}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.organization.taxId}
              </dt>
              <dd className="mt-0.5 text-foreground">
                <bdi
                  dir="ltr"
                  data-organization-tax-id
                  className="font-medium tracking-wide"
                >
                  {ORGANIZATION.taxId}
                </bdi>
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-3 border-t border-border/70 p-4 sm:p-5 md:border-t-0 md:border-s">
          <h2 className="text-xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
            {labels.detail.statement.heading}
          </h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.statement.id}
              </dt>
              <dd className="mt-0.5 font-medium text-foreground">
                <bdi dir="ltr">{statement.id}</bdi>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.statement.period}
              </dt>
              <dd className="mt-0.5 text-foreground">
                {formatStatementPeriodRange(locale, statement.month)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-3 border-t border-border/70 p-4 sm:p-5 md:border-t-0 md:border-s">
          <h2 className="text-xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
            {labels.detail.settlement.heading}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <PaidOnlineBadge labels={labels.paymentStatus} />
            <StatementCycleBadge
              cycle={statement.cycle}
              labels={labels.cycle}
            />
          </div>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.settlement.issuedAt}
              </dt>
              <dd className="mt-0.5 text-foreground">
                {formatStatementDate(locale, statement.issuedAt)}
              </dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-foreground-muted">
            {labels.detail.settlement.note}
          </p>
        </section>
      </div>
    </Card>
  );
}

function RequesterCue({
  trip,
  labels,
}: {
  trip: CorporateTrip;
  labels: ExpensesLabels;
}) {
  if (trip.requesterId === trip.passengerId) {
    return null;
  }
  return (
    <span className="mt-0.5 block text-xs font-normal text-foreground-muted">
      {fillTemplate(labels.detail.trips.requesterCue, {
        name: trip.requesterName,
      })}
    </span>
  );
}

function ConstituentTripsTable({
  statement,
  labels,
  locale,
  captionId,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
  captionId: string;
}) {
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      data-statement-table
      className="hidden overflow-x-auto overscroll-contain md:block print:block"
    >
      <table className="w-full min-w-[56rem] border-collapse text-start text-sm print:min-w-0 print:text-[11px]">
        <caption id={captionId} className="sr-only">
          {fillTemplate(labels.detail.trips.caption, { id: statement.id })}
        </caption>
        <thead>
          <tr className="bg-surface-field text-foreground-muted">
            <th
              scope="col"
              className="px-3 py-3 text-start text-xs font-medium whitespace-nowrap print:px-1 print:py-1"
            >
              {labels.detail.trips.reference}
            </th>
            <th
              scope="col"
              className="px-3 py-3 text-start text-xs font-medium whitespace-nowrap print:px-1 print:py-1"
            >
              {labels.detail.trips.receiptReference}
            </th>
            <th
              scope="col"
              className="px-3 py-3 text-start text-xs font-medium print:px-1 print:py-1"
            >
              {labels.detail.trips.passenger}
            </th>
            <th
              scope="col"
              className="px-3 py-3 text-start text-xs font-medium print:px-1 print:py-1"
            >
              {labels.detail.trips.route}
            </th>
            <th
              scope="col"
              className="px-3 py-3 text-start text-xs font-medium whitespace-nowrap print:px-1 print:py-1"
            >
              {labels.detail.trips.status}
            </th>
            <th
              scope="col"
              className="px-3 py-3 text-end text-xs font-medium whitespace-nowrap print:px-1 print:py-1"
            >
              {labels.detail.trips.fare}
            </th>
          </tr>
        </thead>
        <tbody>
          {statement.trips.map((trip) => (
            <tr
              key={trip.id}
              data-statement-trip-row
              className="border-t border-border/70"
            >
              <td className={TABLE_CELL_CLASS_NAME}>
                <bdi
                  dir="ltr"
                  className="inline-block text-xs font-semibold tracking-wide text-foreground whitespace-nowrap"
                >
                  {trip.reference}
                </bdi>
              </td>
              <td className={TABLE_CELL_CLASS_NAME}>
                <bdi
                  dir="ltr"
                  className="inline-block text-xs font-medium tracking-wide text-foreground whitespace-nowrap"
                >
                  {trip.receiptReference}
                </bdi>
              </td>
              <td className={TABLE_CELL_CLASS_NAME}>
                <p className="font-medium text-foreground">
                  {trip.passengerName}
                </p>
                <RequesterCue trip={trip} labels={labels} />
              </td>
              <td className={TABLE_CELL_CLASS_NAME}>
                <div className="space-y-0.5">
                  <p className="flex flex-wrap gap-x-1.5">
                    <span className="text-foreground-muted">
                      {labels.detail.trips.from}
                    </span>
                    <span className="text-foreground">{trip.from}</span>
                  </p>
                  <p className="flex flex-wrap gap-x-1.5">
                    <span className="text-foreground-muted">
                      {labels.detail.trips.to}
                    </span>
                    <span className="text-foreground">{trip.to}</span>
                  </p>
                </div>
              </td>
              <td className={TABLE_CELL_CLASS_NAME}>
                <TripStatusBadge
                  status={trip.status}
                  labels={labels.detail.status}
                />
              </td>
              <td
                className={cn(
                  TABLE_CELL_CLASS_NAME,
                  "text-end font-semibold text-foreground whitespace-nowrap tabular-nums",
                )}
              >
                <bdi dir="ltr">
                  {formatIllustrativeUsd(trip.fareUsd, locale)}
                </bdi>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConstituentTripsMobileList({
  statement,
  labels,
  locale,
  captionLabel,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
  captionLabel: string;
}) {
  return (
    <ul aria-label={captionLabel} className="md:hidden print:hidden">
      {statement.trips.map((trip) => (
        <li
          key={trip.id}
          data-statement-trip-card
          className="min-w-0 space-y-3 border-t border-border/70 p-4 first:border-t-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground-muted">
                {labels.detail.trips.reference}
              </p>
              <bdi
                dir="ltr"
                className="mt-0.5 block text-xs font-semibold tracking-wide text-foreground"
              >
                {trip.reference}
              </bdi>
            </div>
            <TripStatusBadge
              status={trip.status}
              labels={labels.detail.status}
            />
          </div>

          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.trips.receiptReference}
              </dt>
              <dd className="mt-0.5">
                <bdi
                  dir="ltr"
                  className="text-xs font-medium tracking-wide text-foreground"
                >
                  {trip.receiptReference}
                </bdi>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.trips.passenger}
              </dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {trip.passengerName}
                <RequesterCue trip={trip} labels={labels} />
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.detail.trips.route}
              </dt>
              <dd className="mt-0.5 space-y-0.5">
                <p className="flex flex-wrap gap-x-1.5">
                  <span className="text-foreground-muted">
                    {labels.detail.trips.from}
                  </span>
                  <span className="text-foreground">{trip.from}</span>
                </p>
                <p className="flex flex-wrap gap-x-1.5">
                  <span className="text-foreground-muted">
                    {labels.detail.trips.to}
                  </span>
                  <span className="text-foreground">{trip.to}</span>
                </p>
              </dd>
            </div>
          </dl>

          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3 text-sm">
            <span className="text-foreground-muted">
              {labels.detail.trips.fare}
            </span>
            <span className="font-semibold text-foreground whitespace-nowrap tabular-nums">
              <bdi dir="ltr">{formatIllustrativeUsd(trip.fareUsd, locale)}</bdi>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ConstituentTripsSection({
  statement,
  labels,
  locale,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  const headingId = useId();
  const captionId = useId();
  const countLabel = fillTemplate(labels.detail.trips.caption, {
    id: statement.id,
  });

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 id={headingId} className="masar-heading-sm text-foreground-strong">
          {labels.detail.trips.heading}
        </h2>
        <span className="inline-flex min-h-6 items-center justify-center rounded-[var(--radius-pill)] bg-brand-soft px-2.5 text-sm font-semibold text-brand-link tabular-nums">
          {formatCount(statement.tripCount, locale)}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-foreground-muted">
        {labels.detail.trips.receiptNote}
      </p>

      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        {statement.trips.length === 0 ? (
          <div
            data-statement-trips-empty
            className="flex flex-col items-center gap-2 px-6 py-12 text-center"
          >
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link">
              <ReceiptText aria-hidden="true" className="size-6" />
            </span>
            <p className="masar-heading-sm text-foreground-strong">
              {labels.detail.trips.emptyTitle}
            </p>
            <p className="max-w-md text-sm text-foreground-muted">
              {labels.detail.trips.emptyDescription}
            </p>
          </div>
        ) : (
          <>
            <ConstituentTripsTable
              statement={statement}
              labels={labels}
              locale={locale}
              captionId={captionId}
            />
            <ConstituentTripsMobileList
              statement={statement}
              labels={labels}
              locale={locale}
              captionLabel={countLabel}
            />
          </>
        )}
      </Card>
      <p role="status" className="sr-only">
        {countLabel}
      </p>
    </section>
  );
}

function ReconciledTotals({
  statement,
  labels,
  locale,
}: {
  statement: ExpenseStatement;
  labels: ExpensesLabels;
  locale: AppLocale;
}) {
  const headingId = useId();
  const cancelledFareUsd = statement.trips
    .filter((trip) => trip.status === "cancelled")
    .reduce((sum, trip) => sum + trip.fareUsd, 0);

  return (
    <section aria-labelledby={headingId}>
      <Card
        surface="light"
        padding="md"
        className="space-y-4 rounded-[12px] border-border shadow-[var(--shadow-card)]"
      >
        <h2 id={headingId} className="masar-heading-sm text-foreground-strong">
          {labels.detail.totals.heading}
        </h2>

        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[10px] border border-border/70 bg-surface-field/60 p-3">
            <dt className="text-xs font-medium text-foreground-muted">
              {labels.detail.totals.tripCount}
            </dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {formatCount(statement.tripCount, locale)}
            </dd>
          </div>
          <div className="rounded-[10px] border border-border/70 bg-surface-field/60 p-3">
            <dt className="text-xs font-medium text-foreground-muted">
              {labels.detail.totals.completed}
            </dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {formatCount(statement.completedCount, locale)}
            </dd>
          </div>
          <div className="rounded-[10px] border border-border/70 bg-surface-field/60 p-3">
            <dt className="text-xs font-medium text-foreground-muted">
              {labels.detail.totals.cancelled}
            </dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {formatCount(statement.cancelledCount, locale)}
            </dd>
          </div>
        </dl>

        {statement.cancelledCount > 0 ? (
          <p
            data-statement-cancelled-note
            className="flex items-start gap-2 rounded-[10px] border border-border/70 bg-brand-soft/60 p-3 text-xs leading-relaxed text-foreground"
          >
            <Info
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0 text-brand-link"
            />
            <span>
              {fillTemplate(labels.detail.totals.cancelledNote, {
                amount: formatIllustrativeUsd(cancelledFareUsd, locale),
                count: formatCount(statement.cancelledCount, locale),
              })}
            </span>
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-foreground-muted">
            {labels.detail.totals.settlement}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <CheckCircle2
              aria-hidden="true"
              className="size-4 text-brand-link"
            />
            <span>{labels.detail.totals.settlementValue}</span>
          </span>
        </div>

        <div aria-hidden="true" className="h-px w-full bg-workspace-gold/60" />

        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="text-sm font-medium text-foreground-muted">
            {labels.detail.totals.totalPaid}
          </p>
          <p
            data-statement-total
            className="text-2xl font-semibold text-brand-link tabular-nums sm:text-3xl"
          >
            <bdi dir="ltr">
              {formatIllustrativeUsd(statement.totalPaidUsd, locale)}
            </bdi>
          </p>
        </div>
      </Card>
    </section>
  );
}

function AdminExpenseDetail({
  id,
  labels,
  locale,
  data,
}: CorporateExpenseDetailProps) {
  if (data?.status === "loading") {
    return (
      <div className="space-y-5">
        <DetailHeader labels={labels} locale={locale} />
        <div aria-busy="true" className="space-y-4">
          <p role="status" className="sr-only">
            {labels.detail.loading}
          </p>
          <Skeleton className="h-40 w-full rounded-[12px]" />
          <Skeleton className="h-64 w-full rounded-[12px]" />
          <Skeleton className="h-44 w-full rounded-[12px]" />
        </div>
      </div>
    );
  }

  if (data?.status === "error") {
    return (
      <div className="space-y-5">
        <DetailHeader labels={labels} locale={locale} />
        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
          <div className="p-4 sm:p-5">
            <Alert variant="danger" surface="light">
              <AlertTitle>{labels.detail.errorTitle}</AlertTitle>
              <AlertDescription>
                {labels.detail.errorDescription}
              </AlertDescription>
            </Alert>
          </div>
        </Card>
      </div>
    );
  }

  const statement =
    data?.status === "ready"
      ? data.statement
      : (findExpenseStatementById(id) ?? null);

  if (!statement) {
    return (
      <div className="space-y-5">
        <DetailHeader labels={labels} locale={locale} />
        <Card
          surface="light"
          padding="none"
          data-statement-empty
          className={CARD_CLASS_NAME}
        >
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link">
              <FileQuestion aria-hidden="true" className="size-6" />
            </span>
            <h2 className="masar-heading-sm text-foreground-strong">
              {labels.detail.emptyTitle}
            </h2>
            <p className="max-w-md text-sm text-foreground-muted">
              {labels.detail.emptyDescription}
            </p>
            <Link
              href="/dashboard/expenses"
              className={cn(
                buttonVariants({
                  variant: "outline",
                  size: "sm",
                  shape: "pill",
                }),
                "mt-2 min-h-11",
              )}
            >
              <DirectionalIcon icon={ArrowLeft} className="size-4" />
              <span>{labels.detail.backToStatements}</span>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <DetailHeader labels={labels} locale={locale} statement={statement} />
      <PrintLetterhead statement={statement} labels={labels} locale={locale} />
      <MetadataCard statement={statement} labels={labels} locale={locale} />
      <ConstituentTripsSection
        statement={statement}
        labels={labels}
        locale={locale}
      />
      <ReconciledTotals statement={statement} labels={labels} locale={locale} />
      <p className="text-xs text-foreground-subtle">{labels.simulationNote}</p>
    </div>
  );
}

/**
 * Admin-gated corporate statement detail. The simulated role is checked before
 * any statement, tax ID or trip data is looked up or rendered.
 */
export function CorporateExpenseDetail(props: CorporateExpenseDetailProps) {
  const { role } = useWorkspaceRole();

  if (role !== "admin") {
    return <ExpensesRestrictedState labels={props.labels.restricted} />;
  }

  return <AdminExpenseDetail {...props} />;
}
