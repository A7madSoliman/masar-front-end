"use client";

import { useId } from "react";
import { ReceiptText } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatUsdFromCents } from "@/features/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { fillTemplate, formatCount } from "../model/format";
import type { CorporateTrip, ExpenseStatement } from "../model/types";
import { TripStatusBadge } from "./trip-status-badge";

type ExpensesLabels = AppMessages["dashboard"]["expenses"];

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

const TABLE_CELL_CLASS_NAME = "px-3 py-3 align-top print:px-1 print:py-1";

function RequesterCue({
  trip,
  labels,
}: {
  trip: CorporateTrip;
  labels: ExpensesLabels;
}) {
  if (!trip.bookedForSomeoneElse) {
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
                  className="inline-block text-xs font-semibold tracking-wide whitespace-nowrap text-foreground"
                >
                  {trip.reference}
                </bdi>
              </td>
              <td className={TABLE_CELL_CLASS_NAME}>
                <bdi
                  dir="ltr"
                  className="inline-block text-xs font-medium tracking-wide whitespace-nowrap text-foreground"
                >
                  {trip.receiptReference ?? "—"}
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
                    <span className="text-foreground">
                      {trip.to ?? labels.detail.trips.noDropoff}
                    </span>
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
                  "text-end font-semibold whitespace-nowrap text-foreground tabular-nums",
                )}
              >
                <bdi dir="ltr">
                  {formatUsdFromCents(trip.fareCents, locale, trip.currency)}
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
                  {trip.receiptReference ?? "—"}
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
                  <span className="text-foreground">
                    {trip.to ?? labels.detail.trips.noDropoff}
                  </span>
                </p>
              </dd>
            </div>
          </dl>

          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3 text-sm">
            <span className="text-foreground-muted">
              {labels.detail.trips.fare}
            </span>
            <span className="font-semibold whitespace-nowrap text-foreground tabular-nums">
              <bdi dir="ltr">
                {formatUsdFromCents(trip.fareCents, locale, trip.currency)}
              </bdi>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ConstituentTripsSection({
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
