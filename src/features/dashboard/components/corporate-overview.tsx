"use client";

import { Activity, CheckCircle2, RotateCcw, Route, Wallet } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatUsdFromCents } from "@/features/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  useCorporateOverview,
  type OverviewData,
} from "../hooks/use-corporate-overview";
import { formatCount, formatStatementMonth } from "../model/format";
import { KpiGrid, KpiGridSkeleton, type KpiItem } from "./overview-kpi-grid";
import { RecentTripsCard } from "./recent-trips-card";
import { useCorporateWorkspace } from "./workspace-context";

type OverviewLabels = AppMessages["dashboard"]["overview"];

export type { OverviewData };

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
 * Role-aware corporate overview backed by `GET /api/v1/corporate/overview`.
 * Admins receive 4 KPIs (including monthly paid spend); employees receive 3
 * personal KPIs without financial spend totals.
 */
export function CorporateOverview({
  labels,
  locale,
  data,
}: {
  labels: OverviewLabels;
  locale: AppLocale;
  data?: OverviewData;
}) {
  const { role } = useCorporateWorkspace();
  const { activeData, handleRetry } = useCorporateOverview({ data });
  const isAdmin = role === "admin";
  const monthLabel =
    activeData.status === "ready"
      ? formatStatementMonth(locale, activeData.month)
      : formatStatementMonth(locale);

  if (activeData.status === "loading") {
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

  if (activeData.status === "error") {
    return (
      <div className="space-y-5">
        <OverviewHeader labels={labels} monthLabel={monthLabel} />
        <div className="space-y-4">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
          {data === undefined ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              data-corporate-overview-retry
              onClick={handleRetry}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>{labels.retry}</span>
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const { summary, recentTrips } = activeData;
  const showSpendKpi = isAdmin && summary.monthlyPaidSpendCents !== undefined;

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

  if (showSpendKpi && summary.monthlyPaidSpendCents !== undefined) {
    kpis.push({
      key: "spend",
      icon: Wallet,
      label: labels.kpi.monthlySpend,
      value: formatUsdFromCents(
        summary.monthlyPaidSpendCents,
        locale,
        summary.currency,
      ),
      hint: labels.kpi.paidOnline,
    });
  }

  return (
    <div data-corporate-overview className="space-y-5">
      <OverviewHeader labels={labels} monthLabel={monthLabel} />
      <KpiGrid
        items={kpis}
        label={labels.kpi.label}
        className={showSpendKpi ? "xl:grid-cols-4" : "xl:grid-cols-3"}
      />
      <RecentTripsCard trips={recentTrips} labels={labels} locale={locale} />
    </div>
  );
}
