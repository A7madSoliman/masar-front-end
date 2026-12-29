"use client";

import { useCallback, useEffect, useState } from "react";
import { getCorporateStatementDetail } from "@/lib/api/corporate";
import { useCorporateWorkspace } from "../components/workspace-context";
import { adaptCorporateStatementDetailResponse } from "../model/corporate-api-adapter";
import {
  isAbortError,
  isStatementNotFoundError,
} from "../model/corporate-errors";
import type { ExpenseStatement, Organization } from "../model/types";
import { useWorkspaceSessionGuard } from "./use-workspace-session-guard";

export type ExpenseDetailData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      organization: Organization | null;
      statement: ExpenseStatement | null;
    };

/**
 * Admin-only hook powering `/dashboard/expenses/[id]` via
 * `GET /api/v1/corporate/statements/:id`. Must only be mounted inside the
 * synchronous `role === "admin"` branch so employees issue zero requests.
 */
export function useCorporateStatementDetail({
  id,
  data,
}: {
  id: string;
  data?: ExpenseDetailData;
}) {
  const { organizationId, requestOrganizationId } = useCorporateWorkspace();
  const {
    sessionRef,
    isMountedRef,
    handleCorporateAccessError,
    isStaleRequest,
  } = useWorkspaceSessionGuard();
  const [liveData, setLiveData] = useState<ExpenseDetailData>({
    status: "loading",
  });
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

    getCorporateStatementDetail(id, {
      organizationId: requestOrganizationId,
      signal: controller.signal,
    })
      .then((response) => {
        if (
          controller.signal.aborted ||
          isStaleRequest(requestUserId, organizationId)
        ) {
          return;
        }
        const adapted = adaptCorporateStatementDetailResponse(response);
        setLiveData({
          status: "ready",
          organization: adapted.organization,
          statement: adapted.statement,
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
        if (handled || !isMountedRef.current) {
          return;
        }
        if (isStatementNotFoundError(error)) {
          setLiveData({
            status: "ready",
            organization: null,
            statement: null,
          });
          return;
        }
        setLiveData({ status: "error" });
      });

    return () => {
      controller.abort();
    };
  }, [
    id,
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
