"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Plus,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { clearBookingHandoff } from "@/features/booking";
import { getAccountOverview } from "@/lib/api/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, useRouter } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  fillTemplate,
  formatCount,
  formatTripDateTime,
} from "@/lib/format-workspace";
import {
  adaptAccountOverviewResponse,
  isAbortError,
  isUnauthorizedApiError,
} from "../model/account-api-adapter";
import type { PersonalBooking, PersonalBookingSummary } from "../model/types";
import { AccountEmptyState } from "./account-empty-state";
import {
  AccountBookingStatusBadge,
  AccountPaidOnlineBadge,
} from "./account-status-badge";
import { useAccountProfile } from "./account-profile-context";

type AccountLabels = AppMessages["account"];
type OverviewLabels = AccountLabels["overview"];
export type AccountOverviewLabels = Pick<
  AccountLabels,
  "overview" | "status" | "paymentStatus" | "vehicleClasses"
>;

export type AccountOverviewData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      summary: PersonalBookingSummary;
      nextUpcomingBooking: PersonalBooking | null;
      recentBookings: readonly PersonalBooking[];
    };

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

const KPI_CONFIG: ReadonlyArray<{
  key: keyof Pick<
    PersonalBookingSummary,
    "totalBookings" | "upcomingBookings" | "completedBookings"
  >;
  labelKey: "total" | "upcoming" | "completed";
  hintKey: "totalHint" | "upcomingHint" | "completedHint";
  icon: LucideIcon;
  tint: string;
}> = [
  {
    key: "totalBookings",
    labelKey: "total",
    hintKey: "totalHint",
    icon: CalendarDays,
    tint: "bg-brand-soft text-brand-link",
  },
  {
    key: "upcomingBookings",
    labelKey: "upcoming",
    hintKey: "upcomingHint",
    icon: Activity,
    tint: "bg-info-bg text-info-fg",
  },
  {
    key: "completedBookings",
    labelKey: "completed",
    hintKey: "completedHint",
    icon: CheckCircle2,
    tint: "bg-success-bg text-success-fg",
  },
];

function OverviewHeader({ labels }: { labels: OverviewLabels }) {
  const { profile } = useAccountProfile();

  return (
    <header data-account-overview-header className="space-y-2">
      <p className="text-xs font-semibold tracking-[0.14em] text-brand-link uppercase">
        {labels.eyebrow}
      </p>
      <h1 className="masar-heading-md text-foreground-strong">
        {labels.title}
      </h1>
      <p className="max-w-2xl text-sm text-foreground-muted">
        {labels.description}
      </p>
      {profile ? (
        <p
          data-account-identity-note
          className="text-xs leading-relaxed text-foreground-muted"
        >
          {fillTemplate(labels.identityNote, {
            name: profile.fullName,
            email: profile.email,
          })}
        </p>
      ) : null}
    </header>
  );
}

function OverviewKpis({
  summary,
  labels,
  locale,
}: {
  summary: PersonalBookingSummary;
  labels: OverviewLabels;
  locale: AppLocale;
}) {
  return (
    <ul aria-label={labels.kpi.label} className="grid gap-3 sm:grid-cols-3">
      {KPI_CONFIG.map(({ key, labelKey, hintKey, icon: Icon, tint }) => (
        <li
          key={key}
          data-account-kpi={labelKey}
          className="flex min-w-0 items-center gap-3 rounded-[16px] border border-border bg-surface-light p-4 shadow-[var(--shadow-card)]"
        >
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-11 shrink-0 items-center justify-center rounded-full",
              tint,
            )}
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs leading-snug font-medium text-foreground-muted sm:text-sm">
              {labels.kpi[labelKey]}
            </p>
            <p
              data-account-kpi-value={labelKey}
              className="mt-0.5 text-2xl leading-tight font-semibold text-foreground-strong tabular-nums"
            >
              <bdi dir="ltr">{formatCount(summary[key], locale)}</bdi>
            </p>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {labels.kpi[hintKey]}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function NextUpcomingCard({
  booking,
  labels,
  locale,
}: {
  booking: PersonalBooking | null;
  labels: AccountOverviewLabels;
  locale: AppLocale;
}) {
  const copy = labels.overview.nextTrip;

  return (
    <Card
      surface="dark"
      padding="none"
      data-upcoming-trip
      className="relative overflow-hidden rounded-[16px] border-2 border-workspace-gold bg-[linear-gradient(160deg,var(--color-workspace-kpi-start)_0%,var(--color-workspace-kpi-end)_100%)] text-white shadow-[var(--shadow-gold-glow)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand-secondary/20 blur-3xl"
      />
      <div className="relative space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-semibold tracking-[0.16em] text-workspace-gold-soft uppercase">
            {copy.eyebrow}
          </h2>
          {booking ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <AccountBookingStatusBadge
                status={booking.status}
                labels={labels.status}
                surface="dark"
              />
              <AccountPaidOnlineBadge
                labels={labels.paymentStatus}
                surface="dark"
              />
            </div>
          ) : null}
        </div>

        {booking ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/60">{copy.from}</p>
                <p className="mt-0.5 text-base font-semibold text-white sm:text-lg">
                  {booking.from}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/60">{copy.to}</p>
                <p className="mt-0.5 text-base font-semibold text-white sm:text-lg">
                  {booking.to ?? copy.noDropoff}
                </p>
              </div>
            </div>

            <dl className="grid gap-3 rounded-[12px] border border-white/10 bg-white/5 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-white/65">
                  {booking.timing === "onDemand"
                    ? copy.pickupOnDemand
                    : copy.pickup}
                </dt>
                <dd className="mt-1 text-sm font-medium text-white">
                  {formatTripDateTime(booking.scheduledAt, locale)}
                  <span className="mt-0.5 block text-xs font-normal text-white/60">
                    {copy.cairoTime}
                  </span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-white/65">
                  {copy.vehicle}
                </dt>
                <dd className="mt-1 text-sm font-medium text-white">
                  {labels.vehicleClasses[booking.vehicleClassId]}
                  <span className="mt-0.5 block text-xs font-normal text-white/60">
                    {booking.vehicleModel ?? copy.classOnly}
                  </span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-white/65">
                  {copy.passenger}
                </dt>
                <dd className="mt-1 text-sm font-medium text-white">
                  {booking.passengerName}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-white/65">
                  {copy.reference}
                </dt>
                <dd className="mt-1 text-sm font-semibold tracking-wide text-white">
                  <bdi dir="ltr" data-upcoming-trip-reference>
                    {booking.reference}
                  </bdi>
                </dd>
              </div>
            </dl>

            <Link
              href="/account/bookings"
              data-upcoming-trip-link
              className={cn(
                buttonVariants({
                  variant: "primary",
                  size: "md",
                  shape: "pill",
                }),
                "min-h-11 w-full px-5 sm:w-auto",
              )}
            >
              <span>{copy.viewBookings}</span>
              <DirectionalIcon icon={ArrowRight} className="size-4" />
            </Link>
          </>
        ) : (
          <div
            data-upcoming-trip-none
            className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          >
            <div className="space-y-1">
              <p className="masar-heading-sm text-white">{copy.noneTitle}</p>
              <p className="max-w-xl text-sm text-white/70">
                {copy.noneDescription}
              </p>
            </div>
            <Link
              href="/booking"
              onClick={() => clearBookingHandoff()}
              className={cn(
                buttonVariants({
                  variant: "primary",
                  size: "md",
                  shape: "pill",
                }),
                "min-h-11 w-full px-5 sm:w-auto",
              )}
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>{copy.bookNewTrip}</span>
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}

function RecentBookingsCard({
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

function QuickLinks({ labels }: { labels: OverviewLabels["quickLinks"] }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h2 id={headingId} className="masar-heading-sm text-foreground-strong">
        {labels.title}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/booking"
          data-account-book-trip
          onClick={() => clearBookingHandoff()}
          className="group flex min-w-0 items-start gap-3 rounded-[12px] border border-border bg-surface-light p-4 shadow-[var(--shadow-card)] transition-colors hover:border-border-gold"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-link"
          >
            <Plus className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground-strong">
              {labels.bookTrip}
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-foreground-muted">
              {labels.bookTripDescription}
            </span>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-link">
              <span>{labels.bookTripAction}</span>
              <DirectionalIcon icon={ArrowRight} className="size-3.5" />
            </span>
          </span>
        </Link>

        <Link
          href="/account/profile"
          data-account-profile-link
          className="group flex min-w-0 items-start gap-3 rounded-[12px] border border-border bg-surface-light p-4 shadow-[var(--shadow-card)] transition-colors hover:border-border-gold"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-link"
          >
            <ShieldCheck className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground-strong">
              {labels.profile}
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-foreground-muted">
              {labels.profileDescription}
            </span>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-link">
              <span>{labels.profileAction}</span>
              <DirectionalIcon icon={ArrowRight} className="size-3.5" />
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}

function OverviewLoading({ labels }: { labels: OverviewLabels }) {
  return (
    <div className="space-y-5">
      <OverviewHeader labels={labels} />
      <div aria-busy="true" className="space-y-5">
        <p role="status" className="sr-only">
          {labels.loading}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-[104px] w-full rounded-[16px]" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-[16px]" />
        <Skeleton className="h-64 w-full rounded-[12px]" />
      </div>
    </div>
  );
}

/**
 * Personal account overview consuming server-computed KPIs, earliest booked
 * trip, and recent bookings directly from `GET /api/v1/account/overview`.
 */
export function AccountOverview({
  labels,
  locale,
  data,
}: {
  labels: AccountOverviewLabels;
  locale: AppLocale;
  data?: AccountOverviewData;
}) {
  const session = useOptionalAuthSession();
  const router = useRouter();
  const isMountedRef = useRef(true);
  const sessionRef = useRef(session);
  const [liveData, setLiveData] = useState<AccountOverviewData>({
    status: "loading",
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const handleUnauthorized = useCallback(
    (expectedUserId: string | null) => {
      if (!isMountedRef.current) {
        return;
      }
      const latestSession = sessionRef.current;
      if (latestSession) {
        if (latestSession.status !== "authenticated") {
          return;
        }
        if (
          expectedUserId !== null &&
          latestSession.user?.id !== expectedUserId
        ) {
          return;
        }
        if (expectedUserId !== null && latestSession.clearSessionIfMatches) {
          if (!latestSession.clearSessionIfMatches(expectedUserId)) {
            return;
          }
        } else {
          latestSession.setAuthenticatedUser(null);
        }
      }
      router.replace("/login");
    },
    [router],
  );

  const handleRetry = useCallback(() => {
    setLiveData({ status: "loading" });
    setReloadNonce((current) => current + 1);
  }, []);

  useEffect(() => {
    if (data !== undefined) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();
    getAccountOverview(controller.signal)
      .then((response) => {
        if (controller.signal.aborted || !isMountedRef.current) {
          return;
        }
        const latestSession = sessionRef.current;
        if (
          latestSession &&
          (latestSession.status !== "authenticated" ||
            (requestUserId !== null &&
              latestSession.user?.id !== requestUserId))
        ) {
          return;
        }
        const adapted = adaptAccountOverviewResponse(response);
        setLiveData({
          status: "ready",
          summary: adapted.summary,
          nextUpcomingBooking: adapted.nextUpcomingBooking,
          recentBookings: adapted.recentBookings,
        });
      })
      .catch((error) => {
        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          isAbortError(error)
        ) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized(requestUserId);
          return;
        }
        setLiveData({ status: "error" });
      });

    return () => {
      controller.abort();
    };
  }, [data, reloadNonce, handleUnauthorized]);

  const activeData = data ?? liveData;

  if (activeData.status === "loading") {
    return <OverviewLoading labels={labels.overview} />;
  }

  if (activeData.status === "error") {
    return (
      <div className="space-y-5">
        <OverviewHeader labels={labels.overview} />
        <Alert variant="danger" surface="light">
          <AlertTitle>{labels.overview.errorTitle}</AlertTitle>
          <AlertDescription>
            {labels.overview.errorDescription}
          </AlertDescription>
        </Alert>
        {data === undefined ? (
          <div>
            <Button
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              data-account-overview-retry
              onClick={handleRetry}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>{labels.overview.retry}</span>
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div data-account-overview className="space-y-5">
      <OverviewHeader labels={labels.overview} />
      <OverviewKpis
        summary={activeData.summary}
        labels={labels.overview}
        locale={locale}
      />
      <NextUpcomingCard
        booking={activeData.nextUpcomingBooking}
        labels={labels}
        locale={locale}
      />
      <RecentBookingsCard
        bookings={activeData.recentBookings}
        labels={labels}
        locale={locale}
      />
      <QuickLinks labels={labels.overview.quickLinks} />
    </div>
  );
}
