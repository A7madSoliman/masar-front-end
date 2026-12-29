import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { formatUsdFromCents } from "@/features/booking";
import { fillTemplate } from "../model/format";
import type { CorporateTrip } from "../model/types";
import { TripStatusBadge } from "./trip-status-badge";

type TripsLabels = AppMessages["dashboard"]["trips"];

function TripsPassengerCell({
  trip,
  labels,
  stacked = false,
}: {
  trip: CorporateTrip;
  labels: TripsLabels;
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

interface TripsListProps {
  trips: readonly CorporateTrip[];
  labels: TripsLabels;
  locale: AppLocale;
  onViewDetails: (trip: CorporateTrip) => void;
}

function TripsTable({
  trips,
  labels,
  locale,
  onViewDetails,
  captionId,
}: TripsListProps & { captionId: string }) {
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="hidden overflow-x-auto overscroll-contain md:block"
    >
      <table className="w-full min-w-[54rem] border-collapse text-start text-sm">
        <caption id={captionId} className="sr-only">
          {labels.table.caption}
        </caption>
        <thead>
          <tr className="bg-surface-field text-foreground-muted">
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.reference}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium"
            >
              {labels.table.passenger}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium"
            >
              {labels.table.from}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium"
            >
              {labels.table.to}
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
              {labels.table.fare}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-end text-xs font-medium whitespace-nowrap"
            >
              {labels.table.details}
            </th>
          </tr>
        </thead>
        <tbody>
          {trips.map((trip) => (
            <tr
              key={trip.id}
              data-trip-row
              className="border-t border-border/70 align-middle"
            >
              <td className="px-4 py-3">
                <bdi
                  dir="ltr"
                  className="inline-block text-xs font-semibold tracking-wide text-foreground whitespace-nowrap"
                >
                  {trip.reference}
                </bdi>
              </td>
              <td className="max-w-[12rem] px-4 py-3">
                <TripsPassengerCell trip={trip} labels={labels} />
              </td>
              <td className="max-w-[12rem] px-4 py-3 text-foreground">
                {trip.from}
              </td>
              <td className="max-w-[12rem] px-4 py-3 text-foreground">
                {trip.to ?? labels.table.noDropoff}
              </td>
              <td className="px-4 py-3">
                <TripStatusBadge status={trip.status} labels={labels.status} />
              </td>
              <td className="px-4 py-3 text-end font-semibold text-foreground whitespace-nowrap">
                <bdi dir="ltr">
                  {formatUsdFromCents(trip.fareCents, locale, trip.currency)}
                </bdi>
              </td>
              <td className="px-4 py-3 text-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  shape="pill"
                  data-trip-details-trigger
                  aria-label={fillTemplate(labels.table.detailsFor, {
                    reference: trip.reference,
                  })}
                  onClick={() => onViewDetails(trip)}
                  className="min-h-11 px-3 text-xs"
                >
                  <Eye aria-hidden="true" className="size-3.5" />
                  {labels.table.details}
                </Button>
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
  onViewDetails,
}: TripsListProps) {
  return (
    <ul aria-label={labels.table.caption} className="md:hidden">
      {trips.map((trip) => (
        <li
          key={trip.id}
          data-trip-card
          className="space-y-3 border-t border-border/70 p-4 first:border-t-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <bdi
              dir="ltr"
              className="text-xs font-semibold tracking-wide text-foreground"
            >
              {trip.reference}
            </bdi>
            <TripStatusBadge status={trip.status} labels={labels.status} />
          </div>

          <TripsPassengerCell trip={trip} labels={labels} stacked />

          <div className="space-y-1 text-sm">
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

          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3 text-sm">
            <span className="text-foreground-muted">{labels.table.fare}</span>
            <span className="font-semibold text-foreground">
              <bdi dir="ltr">
                {formatUsdFromCents(trip.fareCents, locale, trip.currency)}
              </bdi>
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            shape="pill"
            data-trip-details-trigger
            aria-label={fillTemplate(labels.card.viewDetailsFor, {
              reference: trip.reference,
            })}
            onClick={() => onViewDetails(trip)}
            className="min-h-11 w-full px-4 text-sm"
          >
            <Eye aria-hidden="true" className="size-4" />
            {labels.card.viewDetails}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function TripsList({
  trips,
  labels,
  locale,
  onViewDetails,
  captionId,
}: TripsListProps & { captionId: string }) {
  return (
    <>
      <TripsTable
        trips={trips}
        labels={labels}
        locale={locale}
        onViewDetails={onViewDetails}
        captionId={captionId}
      />
      <TripsMobileList
        trips={trips}
        labels={labels}
        locale={locale}
        onViewDetails={onViewDetails}
      />
    </>
  );
}
