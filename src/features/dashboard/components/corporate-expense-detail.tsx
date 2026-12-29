"use client";

import { useId } from "react";
import { ArrowLeft, CheckCircle2, FileQuestion, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { formatUsdFromCents } from "@/features/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { fillTemplate, formatCount } from "../model/format";
import { findExpenseStatementById } from "../model/selectors";
import type { ExpenseStatement } from "../model/types";
import { ConstituentTripsSection } from "./expense-constituent-trips";
import {
  DetailHeader,
  MetadataCard,
  PrintLetterhead,
} from "./expense-statement-header";
import { ExpensesRestrictedState } from "./expenses-restricted-state";
import { useCorporateWorkspace } from "./workspace-context";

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
                amount: formatUsdFromCents(
                  statement.cancelledFareCents,
                  locale,
                  statement.currency,
                ),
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
              {formatUsdFromCents(
                statement.totalPaidCents,
                locale,
                statement.currency,
              )}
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
  const { role } = useCorporateWorkspace();

  if (role !== "admin") {
    return <ExpensesRestrictedState labels={props.labels.restricted} />;
  }

  return <AdminExpenseDetail {...props} />;
}
