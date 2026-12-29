"use client";

import { useCallback, useEffect, useState } from "react";
import { getCorporateOverview } from "@/lib/api/corporate";
import { useCorporateWorkspace } from "../components/workspace-context";
import { adaptCorporateOverviewResponse } from "../model/corporate-api-adapter";
import { isAbortError } from "../model/corporate-errors";
import type { CorporateOverviewSummary, CorporateTrip } from "../model/types";
import { useWorkspaceSessionGuard } from "./use-workspace-session-guard";

export type OverviewData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      month: string;
      summary: CorporateOverviewSummary;
      recentTrips: readonly CorporateTrip[];
    };

/**
 * Fetches live role-scoped corporate overview KPIs and recent trips from
 * `GET /api/v1/corporate/overview` with AbortController cleanup and
 * `expectedUserId`/`organizationId` staleness guards.
 */
export function useCorporateOverview({ data }: { data?: OverviewData }) {
  const { organizationId, requestOrganizationId } = useCorporateWorkspace();
  const {
    sessionRef,
    isMountedRef,
    handleCorporateAccessError,
    isStaleRequest,
  } = useWorkspaceSessionGuard();
  const [liveData, setLiveData] = useState<OverviewData>({ status: "loading" });
  const [reloadNonce, setReloadNonce] = useState(0);

  const handleRetry = useCallback(() => {
    setLiveData({ status: "loading" });
    setReloadNonce((current) => current + 1);
  }, []);

  useEffect(() => {
    if (data !== undefined || !organizationId) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();

    getCorporateOverview(
      { organizationId: requestOrganizationId },
      controller.signal,
    )
      .then((response) => {
        if (
          controller.signal.aborted ||
          isStaleRequest(requestUserId, organizationId)
        ) {
          return;
        }
        const adapted = adaptCorporateOverviewResponse(response);
        setLiveData({
          status: "ready",
          month: adapted.month,
          summary: adapted.summary,
          recentTrips: adapted.recentTrips,
        });
      })
      .catch(async (error) => {
        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          isAbortError(error)
        ) {
          return;
        }
        const handled = await handleCorporateAccessError(error, requestUserId);
        if (!handled && isMountedRef.current) {
          setLiveData({ status: "error" });
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    organizationId,
    requestOrganizationId,
    reloadNonce,
    handleCorporateAccessError,
    isMountedRef,
    isStaleRequest,
    sessionRef,
  ]);

  return {
    activeData: data ?? liveData,
    handleRetry,
  };
}
