"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getAccountOverview } from "@/lib/api/account";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { useAccountSessionGuard } from "../hooks/use-account-session-guard";
import {
  adaptAccountOverviewResponse,
  isAbortError,
  isUnauthorizedApiError,
} from "../model/account-api-adapter";
import type { PersonalBooking, PersonalBookingSummary } from "../model/types";
import {
  NextUpcomingCard,
  OverviewHeader,
  OverviewKpis,
  QuickLinks,
} from "./account-overview-sections";
import { RecentBookingsCard } from "./account-recent-bookings-card";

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
  const { sessionRef, isMountedRef, handleUnauthorized } =
    useAccountSessionGuard();
  const [liveData, setLiveData] = useState<AccountOverviewData>({
    status: "loading",
  });
  const [reloadNonce, setReloadNonce] = useState(0);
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
  }, [data, reloadNonce, handleUnauthorized, isMountedRef, sessionRef]);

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
