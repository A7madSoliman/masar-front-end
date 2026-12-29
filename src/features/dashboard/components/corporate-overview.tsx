"use client";

import { Activity, CheckCircle2, Route, Wallet } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { formatUsdFromCents } from "@/features/booking";
import { formatCount, formatStatementMonth } from "../model/format";
import { TRIPS } from "../model/fixtures";
import { scopedTrips, summarizeTrips } from "../model/selectors";
import type { CorporateTrip } from "../model/types";
import { KpiGrid, KpiGridSkeleton, type KpiItem } from "./overview-kpi-grid";
import { RecentTripsCard } from "./recent-trips-card";
import { useCorporateWorkspace } from "./workspace-context";

type OverviewLabels = AppMessages["dashboard"]["overview"];

export type OverviewData =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; trips: readonly CorporateTrip[] };

export const DEFAULT_OVERVIEW_DATA: OverviewData = {
  status: "ready",
  trips: TRIPS,
};

function OverviewHeader({
  labels,
  monthLabel,
}: {
  labels: OverviewLabels;
  monthLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h1 className="masar-heading-md text-foreground-strong">
          {labels.title}
        </h1>
        <p className="text-sm text-foreground-muted">{labels.description}</p>
      </div>
      <p className="text-sm font-medium text-foreground-muted">{monthLabel}</p>
    </div>
  );
}

function RecentTripsSkeleton() {
  return (
    <Card
      surface="light"
      padding="none"
      className="overflow-hidden rounded-[12px] border-border"
    >
      <div className="border-b border-border/70 p-5">
        <Skeleton className="h-5 w-36" />
      </div>
      <div className="space-y-3 p-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </Card>
  );
}

/**
 * Role-aware corporate overview. Renders loading, error and empty states so the
 * view can be wired to a real async API without changing its presentation.
 */
export function CorporateOverview({
  labels,
  locale,
  data = DEFAULT_OVERVIEW_DATA,
}: {
  labels: OverviewLabels;
  locale: AppLocale;
  data?: OverviewData;
}) {
  const { role } = useCorporateWorkspace();
  const effectiveRole = role ?? "employee";
  const isAdmin = effectiveRole === "admin";
  const monthLabel = formatStatementMonth(locale);

  if (data.status === "loading") {
    return (
      <div className="space-y-5">
        <OverviewHeader labels={labels} monthLabel={monthLabel} />
        <div className="space-y-5" aria-busy="true">
          <p role="status" className="sr-only">
            {labels.loading}
          </p>
          <KpiGridSkeleton count={isAdmin ? 4 : 3} />
          <RecentTripsSkeleton />
        </div>
      </div>
    );
  }

  if (data.status === "error") {
    return (
      <div className="space-y-5">
        <OverviewHeader labels={labels} monthLabel={monthLabel} />
        <Alert variant="danger" surface="light">
          <AlertTitle>{labels.errorTitle}</AlertTitle>
          <AlertDescription>{labels.errorDescription}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const trips = scopedTrips(effectiveRole, data.trips);
  const summary = summarizeTrips(trips);

  const kpis: KpiItem[] = [
    {
      key: "total",
      icon: Route,
      label: labels.kpi.totalTrips,
      value: formatCount(summary.totalTrips, locale),
      hint: isAdmin ? labels.kpi.thisMonth : labels.kpi.personal,
    },
    {
      key: "active",
      icon: Activity,
      label: labels.kpi.activeTrips,
      value: formatCount(summary.activeTrips, locale),
      hint: labels.kpi.thisMonth,
    },
    {
      key: "completed",
      icon: CheckCircle2,
      label: labels.kpi.completedTrips,
      value: formatCount(summary.completedTrips, locale),
      hint: labels.kpi.thisMonth,
    },
  ];

  if (isAdmin) {
    kpis.push({
      key: "spend",
      icon: Wallet,
      label: labels.kpi.monthlySpend,
      value: formatUsdFromCents(summary.monthlyPaidSpendCents, locale),
      hint: labels.kpi.paidOnline,
    });
  }

  return (
    <div className="space-y-5">
      <OverviewHeader labels={labels} monthLabel={monthLabel} />
      <KpiGrid
        items={kpis}
        label={labels.kpi.label}
        className={isAdmin ? "xl:grid-cols-4" : "xl:grid-cols-3"}
      />
      <RecentTripsCard trips={trips} labels={labels} locale={locale} />
      <p className="text-xs text-foreground-subtle">{labels.simulationNote}</p>
    </div>
  );
}
