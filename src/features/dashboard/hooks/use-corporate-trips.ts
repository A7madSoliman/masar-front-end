"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getCorporateTripDetail,
  listCorporateTrips,
  MAX_CORPORATE_SEARCH_LENGTH,
} from "@/lib/api/corporate";
import { useCorporateWorkspace } from "../components/workspace-context";
import {
  adaptCorporateTrip,
  adaptCorporateTripDetail,
} from "../model/corporate-api-adapter";
import { isAbortError, isTripNotFoundError } from "../model/corporate-errors";
import type { TripStatusFilter } from "../model/selectors";
import type {
  CorporatePagination,
  CorporateTrip,
  CorporateTripDetail,
} from "../model/types";
import { useWorkspaceSessionGuard } from "./use-workspace-session-guard";

const PAGE_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 300;

export type TripsData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      trips: readonly CorporateTrip[];
      availableMonths: readonly string[];
      pagination: CorporatePagination;
    };

export type TripDetailLoadState =
  | { status: "idle" }
  | { status: "loading"; reference: string }
  | { status: "ready"; trip: CorporateTripDetail }
  | { status: "notFound"; reference: string }
  | { status: "error"; reference: string };

function buildFallbackDetail(trip: CorporateTrip): CorporateTripDetail {
  return {
    ...trip,
    contactName: trip.requesterName,
    contactEmail: "",
    contactPhone: "",
    receipt: null,
  };
}

/**
 * Manages live corporate trips filtering (`month="all"` default matching
 * BE-006), debounced search, pagination (`GET /api/v1/corporate/trips`), and
 * live trip detail fetching (`GET /api/v1/corporate/trips/:reference`).
 * Filters and selections stay strictly in React memory (never URLs/Storage).
 */
export function useCorporateTrips({ data }: { data?: TripsData }) {
  const { organizationId, requestOrganizationId } = useCorporateWorkspace();
  const {
    sessionRef,
    isMountedRef,
    handleCorporateAccessError,
    isStaleRequest,
  } = useWorkspaceSessionGuard();

  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<TripStatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [liveData, setLiveData] = useState<TripsData>({ status: "loading" });
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [selectedSummary, setSelectedSummary] = useState<CorporateTrip | null>(
    null,
  );
  const [detailState, setDetailState] = useState<TripDetailLoadState>({
    status: "idle",
  });
  const [detailNonce, setDetailNonce] = useState(0);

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
      const clampedValue = nextValue.slice(0, MAX_CORPORATE_SEARCH_LENGTH);
      setSearchInput(clampedValue);
      clearSearchTimer();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        setDebouncedQuery(clampedValue);
        setPage(1);
      }, SEARCH_DEBOUNCE_MS);
    },
    [clearSearchTimer],
  );

  const handleMonthChange = useCallback(
    (nextMonth: string) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setMonthFilter(nextMonth);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const handleStatusChange = useCallback(
    (nextStatus: TripStatusFilter) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setStatusFilter(nextStatus);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const resetFilters = useCallback(() => {
    clearSearchTimer();
    setMonthFilter("all");
    setStatusFilter("all");
    setSearchInput("");
    setDebouncedQuery("");
    setPage(1);
  }, [clearSearchTimer]);

  const handleRetryList = useCallback(() => {
    setLiveData({ status: "loading" });
    setReloadNonce((current) => current + 1);
  }, []);

  const openDetails = useCallback(
    (trip: CorporateTrip) => {
      setSelectedSummary(trip);
      if (data !== undefined) {
        setDetailState({
          status: "ready",
          trip: buildFallbackDetail(trip),
        });
        return;
      }
      setDetailState({ status: "loading", reference: trip.reference });
    },
    [data],
  );

  const closeDetails = useCallback(() => {
    setSelectedSummary(null);
    setDetailState({ status: "idle" });
  }, []);

  const retryDetail = useCallback(() => {
    if (!selectedSummary) {
      return;
    }
    setDetailState({
      status: "loading",
      reference: selectedSummary.reference,
    });
    setDetailNonce((current) => current + 1);
  }, [selectedSummary]);

  useEffect(() => {
    if (data !== undefined || !organizationId) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();

    listCorporateTrips(
      {
        page,
        limit: PAGE_LIMIT,
        month: monthFilter,
        status: statusFilter,
        search: debouncedQuery,
        sort: "bookedAt_desc",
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
        setLiveData({
          status: "ready",
          trips: response.trips.map(adaptCorporateTrip),
          availableMonths: response.availableMonths,
          pagination: response.pagination,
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
    monthFilter,
    statusFilter,
    debouncedQuery,
    reloadNonce,
    handleCorporateAccessError,
    isMountedRef,
    isStaleRequest,
    sessionRef,
  ]);

  useEffect(() => {
    if (data !== undefined || !selectedSummary || !organizationId) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const reference = selectedSummary.reference;
    const controller = new AbortController();

    getCorporateTripDetail(reference, {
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
        setDetailState({
          status: "ready",
          trip: adaptCorporateTripDetail(response.trip),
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
        if (isTripNotFoundError(error)) {
          setDetailState({ status: "notFound", reference });
          return;
        }
        setDetailState({ status: "error", reference });
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    organizationId,
    requestOrganizationId,
    selectedSummary,
    detailNonce,
    handleCorporateAccessError,
    isMountedRef,
    isStaleRequest,
    sessionRef,
  ]);

  const activeData = data ?? liveData;
  const hasActiveFilters =
    monthFilter !== "all" ||
    statusFilter !== "all" ||
    searchInput.trim() !== "";

  const trips = activeData.status === "ready" ? activeData.trips : [];
  const availableMonths =
    activeData.status === "ready" ? activeData.availableMonths : [];
  const pagination: CorporatePagination =
    activeData.status === "ready"
      ? activeData.pagination
      : { page, limit: PAGE_LIMIT, total: 0, totalPages: 0 };

  return {
    monthFilter,
    statusFilter,
    searchInput,
    page,
    setPage,
    handleMonthChange,
    handleStatusChange,
    handleSearchChange,
    resetFilters,
    handleRetryList,
    activeData,
    trips,
    availableMonths,
    pagination,
    hasActiveFilters,
    hasLoadedOnce: data !== undefined ? true : hasLoadedOnce,
    selectedSummary,
    detailState,
    openDetails,
    closeDetails,
    retryDetail,
  };
}
