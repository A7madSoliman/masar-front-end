import { useId } from "react";
import { CarFront, Eye } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { Link } from "@/lib/i18n/navigation";
import { formatUsdFromCents } from "@/features/booking";
import { fillTemplate } from "../model/format";
import type { CorporateTrip } from "../model/types";
import { TripStatusBadge } from "./trip-status-badge";

type OverviewLabels = AppMessages["dashboard"]["overview"];

function PassengerCell({
  trip,
  labels,
  stacked = false,
}: {
  trip: CorporateTrip;
  labels: OverviewLabels;
  stacked?: boolean;
}) {
  const bookedForSomeoneElse = trip.bookedForSomeoneElse;
  return (
    <div className={stacked ? "space-y-0.5" : undefined}>
      <p className="font-medium text-foreground">{trip.passengerName}</p>
      {bookedForSomeoneElse ? (
        <p className="text-xs text-foreground-muted">
          {fillTemplate(labels.table.bookedBy, {
            name: trip.requesterName,
          })}
        </p>
      ) : null}
    </div>
  );
}

function RouteCell({
  trip,
  labels,
}: {
  trip: CorporateTrip;
  labels: OverviewLabels;
}) {
  return (
    <div className="space-y-0.5 text-sm">
      <p className="flex flex-wrap gap-x-1.5">
        <span className="text-foreground-muted">{labels.table.from}</span>
        <span className="text-foreground">{trip.from}</span>
      </p>
      <p className="flex flex-wrap gap-x-1.5">
        <span className="text-foreground-muted">{labels.table.to}</span>
        <span className="text-foreground">
          {trip.to ?? labels.table.noDropoff}
        </span>
      </p>
    </div>
  );
}

function TripsTable({
  trips,
  labels,
  locale,
  captionId,
}: {
  trips: readonly CorporateTrip[];
  labels: OverviewLabels;
  locale: AppLocale;
  captionId: string;
}) {
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="hidden overflow-x-auto md:block"
    >
      <table className="w-full border-collapse text-start text-sm">
        <caption id={captionId} className="sr-only">
          {labels.table.caption}
        </caption>
        <thead>
          <tr className="bg-surface-field text-foreground-muted">
            <th scope="col" className="px-5 py-3 text-start font-medium">
              {labels.table.reference}
            </th>
            <th scope="col" className="px-5 py-3 text-start font-medium">
              {labels.table.passenger}
            </th>
            <th scope="col" className="px-5 py-3 text-start font-medium">
              {labels.table.route}
            </th>
            <th scope="col" className="px-5 py-3 text-start font-medium">
              {labels.table.status}
            </th>
            <th scope="col" className="px-5 py-3 text-end font-medium">
              {labels.table.fare}
            </th>
          </tr>
        </thead>
        <tbody>
          {trips.map((trip) => (
            <tr
              key={trip.id}
              data-trip-row
              className="border-t border-border/70"
            >
              <td className="px-5 py-3">
                <span
                  dir="ltr"
                  className="inline-block text-xs font-semibold tracking-wide text-foreground"
                >
                  {trip.reference}
                </span>
              </td>
              <td className="px-5 py-3">
                <PassengerCell trip={trip} labels={labels} />
              </td>
              <td className="px-5 py-3">
                <RouteCell trip={trip} labels={labels} />
              </td>
              <td className="px-5 py-3">
                <TripStatusBadge status={trip.status} labels={labels.status} />
              </td>
              <td className="px-5 py-3 text-end font-semibold whitespace-nowrap text-foreground">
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

function TripsMobileList({
  trips,
  labels,
  locale,
}: {
  trips: readonly CorporateTrip[];
  labels: OverviewLabels;
  locale: AppLocale;
}) {
  return (
    <ul aria-label={labels.table.caption} className="md:hidden">
      {trips.map((trip) => (
        <li
          key={trip.id}
          data-trip-card
          className="space-y-3 border-t border-border/70 p-4 first:border-t-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              dir="ltr"
              className="text-xs font-semibold tracking-wide text-foreground"
            >
              {trip.reference}
            </span>
            <TripStatusBadge status={trip.status} labels={labels.status} />
          </div>
          <PassengerCell trip={trip} labels={labels} stacked />
          <RouteCell trip={trip} labels={labels} />
          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-2 text-sm">
            <span className="text-foreground-muted">{labels.table.fare}</span>
            <span className="font-semibold text-foreground">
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

export function RecentTripsCard({
  trips,
  labels,
  locale,
}: {
  trips: readonly CorporateTrip[];
  labels: OverviewLabels;
  locale: AppLocale;
}) {
  const captionId = useId();

  return (
    <Card
      surface="light"
      padding="none"
      className="overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 p-4 sm:p-5">
        <h2 className="masar-heading-sm text-foreground-strong">
          {labels.recentTrips}
        </h2>
        <Link
          href="/dashboard/trips"
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-pill)] px-2 text-sm font-medium text-brand-link transition-colors hover:bg-brand-primary/12"
        >
          <Eye aria-hidden="true" className="size-4" />
          <span>{labels.viewAllTrips}</span>
        </Link>
      </div>

      {trips.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-hover">
            <CarFront aria-hidden="true" className="size-6" />
          </span>
          <p className="masar-heading-sm text-foreground-strong">
            {labels.emptyTitle}
          </p>
          <p className="max-w-md text-sm text-foreground-muted">
            {labels.emptyDescription}
          </p>
        </div>
      ) : (
        <>
          <TripsTable
            trips={trips}
            labels={labels}
            locale={locale}
            captionId={captionId}
          />
          <TripsMobileList trips={trips} labels={labels} locale={locale} />
        </>
      )}
    </Card>
  );
}
