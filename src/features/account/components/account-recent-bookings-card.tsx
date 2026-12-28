"use client";

import { useId } from "react";
import { ArrowRight, CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { formatTripDateTime } from "@/lib/format-workspace";
import type { PersonalBooking } from "../model/types";
import { AccountEmptyState } from "./account-empty-state";
import { AccountBookingStatusBadge } from "./account-status-badge";

type AccountLabels = AppMessages["account"];
type AccountOverviewLabels = Pick<
  AccountLabels,
  "overview" | "status" | "paymentStatus" | "vehicleClasses"
>;

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

export function RecentBookingsCard({
  bookings,
  labels,
  locale,
}: {
  bookings: readonly PersonalBooking[];
  labels: AccountOverviewLabels;
  locale: AppLocale;
}) {
  const captionId = useId();
  const copy = labels.overview.recent;

  const pickup = (booking: PersonalBooking) => (
    <>
      {formatTripDateTime(booking.scheduledAt, locale)}
      <span className="mt-0.5 block text-xs text-foreground-muted">
        {copy.cairoTime}
      </span>
    </>
  );

  return (
    <Card
      surface="light"
      padding="none"
      data-recent-bookings
      className={CARD_CLASS_NAME}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 p-4 sm:p-5">
        <h2 className="masar-heading-sm text-foreground-strong">
          {copy.title}
        </h2>
        <Link
          href="/account/bookings"
          data-account-view-all-bookings
          className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-xs)] text-sm font-semibold text-brand-link transition-colors hover:underline"
        >
          <span>{copy.viewAll}</span>
          <DirectionalIcon icon={ArrowRight} className="size-4" />
        </Link>
      </div>

      {bookings.length === 0 ? (
        <AccountEmptyState
          marker="recent"
          icon={<CalendarDays aria-hidden="true" className="size-6" />}
          title={labels.overview.emptyTitle}
          description={labels.overview.emptyDescription}
        />
      ) : (
        <>
          <div
            role="region"
            aria-labelledby={captionId}
            tabIndex={0}
            className="hidden overflow-x-auto overscroll-contain md:block"
          >
            <table className="w-full min-w-[42rem] border-collapse text-start text-sm">
              <caption id={captionId} className="sr-only">
                {copy.caption}
              </caption>
              <thead>
                <tr className="bg-surface-field text-foreground-muted">
                  <th
                    scope="col"
                    className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
                  >
                    {copy.reference}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
                  >
                    {copy.route}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
                  >
                    {copy.pickup}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
                  >
                    {copy.status}
                  </th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr
                    key={booking.id}
                    data-recent-booking-row={booking.reference}
                    className="border-t border-border/70 align-middle"
                  >
                    <th
                      scope="row"
                      className="px-4 py-3 text-start align-middle font-normal"
                    >
                      <bdi
                        dir="ltr"
                        className="inline-block text-xs font-semibold tracking-wide whitespace-nowrap text-foreground"
                      >
                        {booking.reference}
                      </bdi>
                    </th>
                    <td className="px-4 py-3">
                      <p className="flex flex-wrap gap-x-1.5 text-xs text-foreground-muted">
                        <span>{copy.from}</span>
                        <span className="text-foreground">{booking.from}</span>
                      </p>
                      <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-xs text-foreground-muted">
                        <span>{copy.to}</span>
                        <span className="text-foreground">
                          {booking.to ?? copy.noDropoff}
                        </span>
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-foreground">
                      {pickup(booking)}
                    </td>
                    <td className="px-4 py-3">
                      <AccountBookingStatusBadge
                        status={booking.status}
                        labels={labels.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul aria-label={copy.caption} className="md:hidden">
            {bookings.map((booking) => (
              <li
                key={booking.id}
                data-recent-booking-card={booking.reference}
                className="min-w-0 space-y-3 border-t border-border/70 p-4 first:border-t-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground-muted">
                      {copy.reference}
                    </p>
                    <bdi
                      dir="ltr"
                      className="mt-0.5 block text-xs font-semibold tracking-wide text-foreground"
                    >
                      {booking.reference}
                    </bdi>
                  </div>
                  <AccountBookingStatusBadge
                    status={booking.status}
                    labels={labels.status}
                  />
                </div>
                <dl className="space-y-2 text-sm">
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-foreground-muted">
                      {copy.route}
                    </dt>
                    <dd className="mt-0.5 space-y-0.5 text-xs">
                      <p className="flex flex-wrap gap-x-1.5">
                        <span className="text-foreground-muted">
                          {copy.from}
                        </span>
                        <span className="text-foreground">{booking.from}</span>
                      </p>
                      <p className="flex flex-wrap gap-x-1.5">
                        <span className="text-foreground-muted">{copy.to}</span>
                        <span className="text-foreground">
                          {booking.to ?? copy.noDropoff}
                        </span>
                      </p>
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-foreground-muted">
                      {copy.pickup}
                    </dt>
                    <dd className="mt-0.5 text-xs text-foreground">
                      {pickup(booking)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
