"use client";

import { useId } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { clearBookingHandoff } from "@/features/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  fillTemplate,
  formatCount,
  formatTripDateTime,
} from "@/lib/format-workspace";
import type { PersonalBooking, PersonalBookingSummary } from "../model/types";
import {
  AccountBookingStatusBadge,
  AccountPaidOnlineBadge,
} from "./account-status-badge";
import { useAccountProfile } from "./account-profile-context";

type AccountLabels = AppMessages["account"];
type OverviewLabels = AccountLabels["overview"];
type AccountOverviewLabels = Pick<
  AccountLabels,
  "overview" | "status" | "paymentStatus" | "vehicleClasses"
>;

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

export function OverviewHeader({ labels }: { labels: OverviewLabels }) {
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

export function OverviewKpis({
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

export function NextUpcomingCard({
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

export function QuickLinks({
  labels,
}: {
  labels: OverviewLabels["quickLinks"];
}) {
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
