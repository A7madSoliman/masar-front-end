"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  cancelAccountBooking,
  getAccountBookingDetail,
  listAccountBookings,
  MAX_ACCOUNT_SEARCH_LENGTH,
} from "@/lib/api/account";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  adaptBookingDetailResponse,
  adaptCancelledBookingBundle,
  adaptPersonalBooking,
  isAbortError,
  isUnauthorizedApiError,
  mapCancelBookingApiError,
} from "../model/account-api-adapter";
import {
  DEFAULT_PERSONAL_BOOKING_FILTERS,
  hasActivePersonalBookingFilters,
  type PersonalBookingFilters,
  type PersonalBookingSort,
  type PersonalBookingStatusFilter,
} from "../model/selectors";
import type { AccountBookingsData } from "../components/account-bookings";
import type {
  AccountPagination,
  PersonalBooking,
  PersonalBookingDetailBundle,
} from "../model/types";
import { useAccountSessionGuard } from "./use-account-session-guard";
import type { BookingDetailLoadState } from "../components/booking-receipt-dialog";

const PAGE_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 300;

function buildFallbackBundle(
  booking: PersonalBooking,
): PersonalBookingDetailBundle {
  return {
    booking: {
      ...booking,
      payment: null,
    },
    receipt: null,
  };
}

/**
 * State and effects for the personal bookings list: server-side status
 * filtering, debounced search, sorting, pagination
 * (`GET /api/v1/account/bookings`), and authoritative receipt detail
 * loading (`GET /api/v1/account/bookings/:ref`). Filters and selections
 * remain strictly in React state (never URLs/Storage).
 */
export interface CancelBookingNotice {
  variant: "success" | "danger";
  message: string;
  code: string | null;
}

type CancelLabels = AppMessages["account"]["bookings"]["cancel"];

export function useAccountBookings({
  data,
  cancelLabels,
}: {
  data?: AccountBookingsData;
  cancelLabels?: CancelLabels;
}) {
  const { sessionRef, isMountedRef, handleUnauthorized } =
    useAccountSessionGuard();

  const [statusFilter, setStatusFilter] = useState<PersonalBookingStatusFilter>(
    DEFAULT_PERSONAL_BOOKING_FILTERS.status,
  );
  const [sort, setSort] = useState<PersonalBookingSort>(
    DEFAULT_PERSONAL_BOOKING_FILTERS.sort,
  );
  const [searchInput, setSearchInput] = useState(
    DEFAULT_PERSONAL_BOOKING_FILTERS.query,
  );
  const [debouncedQuery, setDebouncedQuery] = useState(
    DEFAULT_PERSONAL_BOOKING_FILTERS.query,
  );
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [liveData, setLiveData] = useState<AccountBookingsData>({
    status: "loading",
  });
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [selectedSummary, setSelectedSummary] =
    useState<PersonalBooking | null>(null);
  const [detailState, setDetailState] = useState<BookingDetailLoadState>({
    status: "idle",
  });
  const [detailNonce, setDetailNonce] = useState(0);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);
  const [cancelDialogError, setCancelDialogError] = useState<string | null>(
    null,
  );
  const [cancelNotice, setCancelNotice] = useState<CancelBookingNotice | null>(
    null,
  );

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelInFlightRef = useRef(false);
  const detailStateRef = useRef<BookingDetailLoadState>(detailState);

  useEffect(() => {
    detailStateRef.current = detailState;
  }, [detailState]);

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
      const clampedValue = nextValue.slice(0, MAX_ACCOUNT_SEARCH_LENGTH);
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

  const handleStatusChange = useCallback(
    (nextStatus: PersonalBookingStatusFilter) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setStatusFilter(nextStatus);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const handleSortChange = useCallback(
    (nextSort: PersonalBookingSort) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setSort(nextSort);
      setPage(1);
    },
    [clearSearchTimer, searchInput],
  );

  const resetFilters = useCallback(() => {
    clearSearchTimer();
    setStatusFilter(DEFAULT_PERSONAL_BOOKING_FILTERS.status);
    setSort(DEFAULT_PERSONAL_BOOKING_FILTERS.sort);
    setSearchInput(DEFAULT_PERSONAL_BOOKING_FILTERS.query);
    setDebouncedQuery(DEFAULT_PERSONAL_BOOKING_FILTERS.query);
    setPage(1);
  }, [clearSearchTimer]);

  const handleRetryList = useCallback(() => {
    setLiveData({ status: "loading" });
    setReloadNonce((current) => current + 1);
  }, []);

  const openDetails = useCallback(
    (booking: PersonalBooking) => {
      setSelectedSummary(booking);
      setCancelDialogOpen(false);
      setCancelDialogError(null);
      setCancelNotice(null);
      if (data !== undefined) {
        setDetailState({
          status: "ready",
          bundle: buildFallbackBundle(booking),
        });
        return;
      }
      setDetailState({ status: "loading", reference: booking.reference });
    },
    [data],
  );

  const closeDetails = useCallback(() => {
    if (cancelInFlightRef.current) {
      return;
    }
    setCancelDialogOpen(false);
    setCancelDialogError(null);
    setCancelNotice(null);
    setSelectedSummary(null);
    setDetailState({ status: "idle" });
  }, []);

  const retryDetail = useCallback(() => {
    if (!selectedSummary) {
      return;
    }
    setDetailState({ status: "loading", reference: selectedSummary.reference });
    setDetailNonce((current) => current + 1);
  }, [selectedSummary]);

  const openCancelDialog = useCallback(() => {
    if (cancelInFlightRef.current) {
      return;
    }
    setCancelDialogError(null);
    setCancelNotice(null);
    setCancelDialogOpen(true);
  }, []);

  const closeCancelDialog = useCallback(() => {
    if (cancelInFlightRef.current) {
      return;
    }
    setCancelDialogError(null);
    setCancelDialogOpen(false);
  }, []);

  const confirmCancelBooking = useCallback(async () => {
    if (cancelInFlightRef.current || !selectedSummary || !cancelLabels) {
      return;
    }
    const targetReference =
      detailStateRef.current.status === "ready"
        ? detailStateRef.current.bundle.booking.reference
        : selectedSummary.reference;
    const requestUserId = sessionRef.current?.user?.id ?? null;

    cancelInFlightRef.current = true;
    setCancelPending(true);
    setCancelDialogError(null);
    try {
      const response = await cancelAccountBooking(targetReference);
      if (!isMountedRef.current) {
        return;
      }
      const latestSession = sessionRef.current;
      if (
        latestSession &&
        (latestSession.status !== "authenticated" ||
          (requestUserId !== null && latestSession.user?.id !== requestUserId))
      ) {
        return;
      }
      const previousBundle =
        detailStateRef.current.status === "ready"
          ? detailStateRef.current.bundle
          : null;
      const adaptedBundle = adaptCancelledBookingBundle(
        response,
        previousBundle,
      );
      setCancelDialogOpen(false);
      setCancelDialogError(null);
      setSelectedSummary((current) =>
        current && current.reference === targetReference
          ? { ...current, status: adaptedBundle.booking.status }
          : current,
      );
      setDetailState({ status: "ready", bundle: adaptedBundle });
      setCancelNotice({
        variant: "success",
        message: cancelLabels.success,
        code: null,
      });
      setReloadNonce((current) => current + 1);
      setDetailNonce((current) => current + 1);
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }
      if (isUnauthorizedApiError(error)) {
        setCancelDialogOpen(false);
        setCancelDialogError(null);
        handleUnauthorized(requestUserId);
        return;
      }
      const mapped = mapCancelBookingApiError(error, cancelLabels.errors);
      if (mapped.keepDialogOpen) {
        setCancelDialogError(mapped.message);
        return;
      }
      setCancelDialogOpen(false);
      setCancelDialogError(null);
      setCancelNotice({
        variant: "danger",
        message: mapped.message,
        code: mapped.code,
      });
      if (mapped.shouldRefresh) {
        setReloadNonce((current) => current + 1);
        if (mapped.code !== "BOOKING_NOT_FOUND") {
          setDetailNonce((current) => current + 1);
        }
      }
    } finally {
      cancelInFlightRef.current = false;
      if (isMountedRef.current) {
        setCancelPending(false);
      }
    }
  }, [
    cancelLabels,
    handleUnauthorized,
    isMountedRef,
    selectedSummary,
    sessionRef,
  ]);

  useEffect(() => {
    if (data !== undefined) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();
    listAccountBookings(
      {
        page,
        limit: PAGE_LIMIT,
        status: statusFilter,
        search: debouncedQuery,
        sort,
      },
      controller.signal,
    )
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
        setLiveData({
          status: "ready",
          bookings: response.bookings.map(adaptPersonalBooking),
          pagination: response.pagination,
        });
        setHasLoadedOnce(true);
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
        setHasLoadedOnce(true);
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    page,
    statusFilter,
    debouncedQuery,
    sort,
    reloadNonce,
    handleUnauthorized,
    isMountedRef,
    sessionRef,
  ]);

  useEffect(() => {
    if (data !== undefined || !selectedSummary) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const reference = selectedSummary.reference;
    const controller = new AbortController();
    getAccountBookingDetail(reference, controller.signal)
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
        setDetailState({
          status: "ready",
          bundle: adaptBookingDetailResponse(response),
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
        setDetailState({ status: "error", reference });
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    selectedSummary,
    detailNonce,
    handleUnauthorized,
    isMountedRef,
    sessionRef,
  ]);

  const activeData = data ?? liveData;
  const activeFilters: PersonalBookingFilters = {
    status: statusFilter,
    query: searchInput,
    sort,
  };
  const hasActiveFilters = hasActivePersonalBookingFilters(activeFilters);

  const bookings = activeData.status === "ready" ? activeData.bookings : [];
  const pagination: AccountPagination =
    activeData.status === "ready"
      ? activeData.pagination
      : { page, limit: PAGE_LIMIT, total: 0, totalPages: 0 };

  return {
    statusFilter,
    sort,
    searchInput,
    page,
    setPage,
    handleSearchChange,
    handleStatusChange,
    handleSortChange,
    resetFilters,
    handleRetryList,
    activeData,
    bookings,
    pagination,
    hasActiveFilters,
    hasLoadedOnce,
    selectedSummary,
    detailState,
    openDetails,
    closeDetails,
    retryDetail,
    cancelDialogOpen,
    cancelPending,
    cancelDialogError,
    cancelNotice,
    openCancelDialog,
    closeCancelDialog,
    confirmCancelBooking,
  };
}
