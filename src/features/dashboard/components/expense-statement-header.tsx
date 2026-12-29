"use client";

import { ChevronRight, Printer, ReceiptText } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  formatStatementDate,
  formatStatementPeriodRange,
} from "../model/format";
import type { ExpenseStatement, Organization } from "../model/types";
import { PaidOnlineBadge, StatementCycleBadge } from "./statement-badges";

type ExpensesLabels = AppMessages["dashboard"]["expenses"];

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

export function DetailHeader({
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

export function PrintLetterhead({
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

export function MetadataCard({
  organization,
  statement,
  labels,
  locale,
}: {
  organization: Organization;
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
                {organization.name}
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
                  {organization.taxId ?? "—"}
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
