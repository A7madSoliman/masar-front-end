"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listCorporateStatements,
  MAX_CORPORATE_SEARCH_LENGTH,
} from "@/lib/api/corporate";
import { useCorporateWorkspace } from "../components/workspace-context";
import { adaptCorporateStatementsListResponse } from "../model/corporate-api-adapter";
import { isAbortError } from "../model/corporate-errors";
import type {
  CorporatePagination,
  ExpenseStatementSummary,
  Organization,
} from "../model/types";
import { useWorkspaceSessionGuard } from "./use-workspace-session-guard";

const PAGE_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 300;

export type ExpensesData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      organization: Organization;
      latestStatement: ExpenseStatementSummary | null;
      availablePeriods: readonly string[];
      statements: readonly ExpenseStatementSummary[];
      pagination: CorporatePagination;
    };

/**
 * Admin-only hook powering `/dashboard/expenses` via
 * `GET /api/v1/corporate/statements`. Must only be mounted inside the
 * synchronous `role === "admin"` branch so employees issue zero requests.
 */
export function useCorporateStatements({ data }: { data?: ExpensesData }) {
  const { organizationId, requestOrganizationId } = useCorporateWorkspace();
  const {
    sessionRef,
    isMountedRef,
    handleCorporateAccessError,
    isStaleRequest,
  } = useWorkspaceSessionGuard();

  const [periodFilter, setPeriodFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [liveData, setLiveData] = useState<ExpensesData>({ status: "loading" });
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSearchTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSearchTimer();
    };
  }, [clearSearchTimer]);

  const handleSearchChange = useCallback(
    (nextValue: string) => {
      const clamped = nextValue.slice(0, MAX_CORPORATE_SEARCH_LENGTH);
      setSearchInput(clamped);
      clearSearchTimer();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        setDebouncedQuery(clamped);
        setPage(1);
      }, SEARCH_DEBOUNCE_MS);
    },
    [clearSearchTimer],
  );

  const handlePeriodChange = useCallback(
    (nextPeriod: string) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setPeriodFilter(nextPeriod);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const resetFilters = useCallback(() => {
    clearSearchTimer();
    setPeriodFilter("all");
    setSearchInput("");
    setDebouncedQuery("");
    setPage(1);
  }, [clearSearchTimer]);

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

    listCorporateStatements(
      {
        page,
        limit: PAGE_LIMIT,
        period: periodFilter,
        search: debouncedQuery,
        organizationId: requestOrganizationId,
      },
      controller.signal,
    )
      .then((response) => {
        if (
          controller.signal.aborted ||
          isStaleRequest(requestUserId, organizationId)
        ) {
          return;
        }
        const adapted = adaptCorporateStatementsListResponse(response);
        setLiveData({
          status: "ready",
          organization: adapted.organization,
          latestStatement: adapted.latestStatement,
          availablePeriods: adapted.availablePeriods,
          statements: adapted.statements,
          pagination: adapted.pagination,
        });
        setHasLoadedOnce(true);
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
          setHasLoadedOnce(true);
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    organizationId,
    requestOrganizationId,
    page,
    periodFilter,
    debouncedQuery,
    reloadNonce,
    handleCorporateAccessError,
    isMountedRef,
    isStaleRequest,
    sessionRef,
  ]);

  const activeData = data ?? liveData;
  const hasActiveFilters = periodFilter !== "all" || searchInput.trim() !== "";
  const statements = activeData.status === "ready" ? activeData.statements : [];
  const availablePeriods =
    activeData.status === "ready" ? activeData.availablePeriods : [];
  const latestStatement =
    activeData.status === "ready" ? activeData.latestStatement : null;
  const pagination: CorporatePagination =
    activeData.status === "ready"
      ? activeData.pagination
      : { page, limit: PAGE_LIMIT, total: 0, totalPages: 0 };

  return {
    periodFilter,
    searchInput,
    page,
    setPage,
    handlePeriodChange,
    handleSearchChange,
    resetFilters,
    handleRetry,
    activeData,
    statements,
    availablePeriods,
    latestStatement,
    pagination,
    hasActiveFilters,
    hasLoadedOnce: data !== undefined ? true : hasLoadedOnce,
  };
}
