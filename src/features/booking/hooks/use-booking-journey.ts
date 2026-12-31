"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useOptionalAuthSession } from "@/features/auth";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  createBookingHoldLive,
  mapTripFieldErrors,
  releaseBookingHoldLive,
  revalidateBookingLive,
  searchBookingVehiclesLive,
  submitBookingPaymentLive,
  syncBookingHoldLive,
} from "../model/booking-api-adapter";
import type { Field, FleetCapacity, TripIssue } from "../model/cairo-schedule";
import { validateTrip } from "../model/cairo-schedule";
import {
  clearBookingDraft,
  isEmptyBookingDraft,
  loadBookingDraft,
  saveBookingDraft,
  type PersistedBookingDraft,
} from "../model/draft-storage";
import {
  BookingHoldRejectedError,
  type CreateBookingHoldService,
  type ReleaseBookingHoldService,
  type RevalidateBookingService,
  type SimulatedPaymentOutcome,
  type SubmitSimulatedPaymentInput,
  type SubmitSimulatedPaymentService,
  type SyncBookingHoldService,
} from "../model/checkout";
import { consumeBookingHandoff, type PackageId } from "../model/handoff";
import { initialJourney, journeyReducer, type Action } from "../model/journey";
import {
  buildVehicleSearchQuery,
  type VehicleSearchResult,
  type VehicleSearchService,
  type VehicleSelection,
} from "../model/vehicle-search";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Partial<Record<PackageId, string>>;

let paymentKeySequence = 0;

function nextIdempotencyKey() {
  paymentKeySequence += 1;
  const suffix = `${Date.now()}-${paymentKeySequence}`;
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `pay-${crypto.randomUUID()}-${suffix}`;
  }
  return `pay-${suffix}`;
}

export function useBookingJourney({
  labels,
  locale = "en",
  packageLabels,
  fleetCapacity,
  capacityLoading = false,
  searchVehicles,
  services = {},
}: {
  labels: Labels;
  locale?: AppLocale;
  packageLabels?: PackageLabels;
  fleetCapacity?: FleetCapacity | null;
  capacityLoading?: boolean;
  searchVehicles?: VehicleSearchService;
  services?: {
    revalidate?: RevalidateBookingService;
    createHold?: CreateBookingHoldService;
    releaseHold?: ReleaseBookingHoldService;
    syncHold?: SyncBookingHoldService;
    pay?: SubmitSimulatedPaymentService;
  };
}) {
  const session = useOptionalAuthSession();
  const [
    {
      step,
      draft,
      revalidation,
      hold,
      payment,
      paymentErrorCode,
      paymentFieldErrors,
      confirmation,
      corporate,
    },
    dispatchState,
  ] = useReducer(journeyReducer, initialJourney);
  const { trip, packageId, vehicle, quote, details, access } = draft;
  const revalidateService = services.revalidate ?? revalidateBookingLive;
  const createHoldService = services.createHold ?? createBookingHoldLive;
  const releaseHoldService = services.releaseHold ?? releaseBookingHoldLive;
  const syncHoldService =
    services.syncHold ?? (services.pay ? undefined : syncBookingHoldLive);
  const payService = services.pay ?? submitBookingPaymentLive;
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<VehicleSearchResult | null>(
    null,
  );
  const [serverTripErrors, setServerTripErrors] = useState<
    Partial<Record<Field, TripIssue>> | undefined
  >(undefined);
  const [holdCreating, setHoldCreating] = useState(false);
  const [renewingHold, setRenewingHold] = useState(false);
  const [releasingBack, setReleasingBack] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [isSyncingHold, setIsSyncingHold] = useState(false);
  const [canCheckPaymentStatus, setCanCheckPaymentStatus] = useState(false);
  const searchRequestId = useRef(0);
  const revalidationRequestId = useRef(0);
  const holdCreateInFlight = useRef(false);
  const renewHoldInFlight = useRef(false);
  const mountedRef = useRef(true);
  const paymentInFlight = useRef(false);
  const paymentLocked =
    payment === "processing" ||
    payment === "pending" ||
    payment === "reconciliationPending";
  const stepRef = useRef(step);
  const paymentStatusRef = useRef(payment);
  const currentHoldRef = useRef<{
    holdId: string;
    guestHoldToken?: string | null;
  } | null>(null);
  const lastPaymentAttemptRef = useRef<{
    outcome: SimulatedPaymentOutcome;
    paymentMethod?: SubmitSimulatedPaymentInput["paymentMethod"];
  } | null>(null);
  const activeHoldRef = useRef<{
    holdId: string;
    guestHoldToken?: string | null;
  } | null>(null);
  const pendingIdempotencyRef = useRef<{
    holdId: string;
    key: string;
  } | null>(null);
  const releaseHoldServiceRef = useRef(releaseHoldService);
  const syncHoldServiceRef = useRef(syncHoldService);
  const initStartedRef = useRef(false);
  const pendingDraftRef = useRef<PersistedBookingDraft | null>(null);
  const pendingRestoreSearchRef = useRef(false);
  const pendingVehicleRef = useRef<VehicleSelection | null>(null);
  const suppressSaveUntilEditRef = useRef(false);
  const prevAuthStatusRef = useRef(session?.status ?? null);
  const [draftHydrated, setDraftHydrated] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    releaseHoldServiceRef.current = releaseHoldService;
  }, [releaseHoldService]);

  useEffect(() => {
    syncHoldServiceRef.current = syncHoldService;
  }, [syncHoldService]);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    paymentStatusRef.current = payment;
  }, [payment]);

  useEffect(() => {
    currentHoldRef.current = hold
      ? { holdId: hold.holdId, guestHoldToken: hold.guestHoldToken }
      : null;
  }, [hold]);

  const clearPendingPaymentAttempt = useCallback(() => {
    pendingIdempotencyRef.current = null;
    lastPaymentAttemptRef.current = null;
    setCanCheckPaymentStatus(false);
  }, []);

  const releaseActiveHold = useCallback(() => {
    const current = activeHoldRef.current;
    if (!current) return;
    activeHoldRef.current = null;
    clearPendingPaymentAttempt();
    setReleaseError(null);
    void releaseHoldServiceRef.current(current.holdId, current.guestHoldToken, {
      keepalive: true,
    });
  }, [clearPendingPaymentAttempt]);

  const dispatch = useCallback(
    (action: Action) => {
      if (
        action.type === "clearPackage" &&
        (holdCreating || renewingHold || paymentLocked)
      ) {
        return;
      }
      if (
        action.type === "edit" ||
        action.type === "hydrate" ||
        action.type === "selectVehicle" ||
        action.type === "next" ||
        action.type === "clearPackage"
      ) {
        suppressSaveUntilEditRef.current = false;
      }
      if (action.type === "newBooking") {
        suppressSaveUntilEditRef.current = false;
        pendingVehicleRef.current = null;
        pendingRestoreSearchRef.current = false;
        clearBookingDraft();
      }
      if (
        action.type === "edit" ||
        action.type === "hydrate" ||
        action.type === "clearPackage" ||
        action.type === "newBooking" ||
        action.type === "back"
      ) {
        setServerTripErrors(undefined);
      }
      if (activeHoldRef.current) {
        const shouldRelease =
          action.type === "edit" ||
          action.type === "editTrip" ||
          action.type === "editDetails" ||
          action.type === "openGateway" ||
          action.type === "selectVehicle" ||
          action.type === "details" ||
          action.type === "clearPackage" ||
          action.type === "changeVehicle" ||
          action.type === "setCorporateContext" ||
          action.type === "newBooking" ||
          action.type === "hydrate" ||
          (action.type === "back" &&
            !paymentLocked &&
            !paymentInFlight.current);
        if (shouldRelease) releaseActiveHold();
      }
      dispatchState(action);
    },
    [holdCreating, paymentLocked, releaseActiveHold, renewingHold],
  );

  useEffect(() => {
    activeHoldRef.current =
      hold?.status === "active"
        ? { holdId: hold.holdId, guestHoldToken: hold.guestHoldToken }
        : null;
  }, [hold]);

  const refreshHoldAfterOutcome = useCallback(
    async (holdId: string, guestHoldToken?: string | null) => {
      const syncFn = syncHoldServiceRef.current;
      if (!syncFn) return;
      setIsSyncingHold(true);
      try {
        const synced = await syncFn(holdId, guestHoldToken);
        if (!synced) return;
        if (currentHoldRef.current?.holdId !== holdId) return;
        if (synced.status === "expired" || synced.status === "released") {
          dispatchState({ type: "holdExpired" });
        } else if (synced.status === "active") {
          activeHoldRef.current = { holdId, guestHoldToken };
          dispatchState({
            type: "holdSynced",
            holdId,
            expiresAt: synced.expiresAt,
          });
        }
      } finally {
        setIsSyncingHold(false);
      }
    },
    [],
  );

  useEffect(() => {
    const canReleaseOnLeave = () => {
      const current = activeHoldRef.current;
      if (!current) return false;
      if (stepRef.current === "confirmation") return false;
      const status = paymentStatusRef.current;
      if (
        paymentInFlight.current ||
        status === "processing" ||
        status === "pending" ||
        status === "reconciliationPending"
      ) {
        return false;
      }
      return true;
    };

    const releaseOnLeave = (event?: PageTransitionEvent) => {
      if (event?.persisted) return;
      if (!canReleaseOnLeave()) return;
      const current = activeHoldRef.current;
      if (!current) return;
      activeHoldRef.current = null;
      void releaseHoldServiceRef.current(
        current.holdId,
        current.guestHoldToken,
        { keepalive: true },
      );
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (stepRef.current !== "payment") return;
      const current = currentHoldRef.current;
      if (!current) return;
      void refreshHoldAfterOutcome(current.holdId, current.guestHoldToken);
    };

    window.addEventListener("pagehide", releaseOnLeave);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pagehide", releaseOnLeave);
      window.removeEventListener("pageshow", handlePageShow);
      releaseOnLeave();
    };
  }, [refreshHoldAfterOutcome]);

  // Hydrate authenticated Single Identity session into the booking draft, and
  // return to an editable guest email if the session signs out pre-checkout.
  useEffect(() => {
    const nextStatus = session?.status ?? null;
    const prevStatus = prevAuthStatusRef.current;
    prevAuthStatusRef.current = nextStatus;

    if (session?.status === "authenticated" && session.user) {
      if (step === "confirmation") return;
      dispatchState({
        type: "syncSessionAccess",
        access: {
          kind: "customer",
          email: session.user.email,
          fullName: session.user.fullName,
          phone: session.user.phone,
        },
      });
      return;
    }
    if (session?.status === "unauthenticated") {
      if (prevStatus === "authenticated") {
        suppressSaveUntilEditRef.current = true;
        clearBookingDraft();
      }
      dispatchState({ type: "clearSessionAccess" });
    }
  }, [session?.status, session?.user, step]);

  // Consume any one-shot in-memory handoff from homepage search bar or package
  // cards first (always overrides stored drafts), otherwise stage a stored
  // non-PII sessionStorage draft for validation and restoration.
  useEffect(() => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;

    const handoff = consumeBookingHandoff();
    if (handoff) {
      pendingDraftRef.current = null;
      pendingRestoreSearchRef.current = false;
      pendingVehicleRef.current = null;
      clearBookingDraft();
      dispatchState({
        type: "hydrate",
        handoff,
        packageDestination:
          handoff.kind === "package"
            ? packageLabels?.[handoff.packageId]
            : undefined,
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraftHydrated(true);
      return;
    }

    const stored = loadBookingDraft();
    if (!stored) {
      setDraftHydrated(true);
      return;
    }
    pendingDraftRef.current = stored;
  }, [packageLabels]);

  const sessionStatus = session?.status ?? null;
  const sessionUserId =
    session?.status === "authenticated" && session.user
      ? session.user.id
      : null;

  // Finalize draft restoration once session status is resolved (and fleet
  // capacity is ready for steps past "trip").
  useEffect(() => {
    if (draftHydrated) return;
    const stored = pendingDraftRef.current;
    if (!stored) return;
    if (sessionStatus === "loading") return;

    const currentUserId =
      sessionStatus === "authenticated" ? sessionUserId : null;
    if (
      (sessionStatus === "error" && stored.ownerUserId !== null) ||
      stored.ownerUserId !== currentUserId
    ) {
      pendingDraftRef.current = null;
      clearBookingDraft();
      setDraftHydrated(true);
      return;
    }

    if (stored.step === "trip") {
      pendingDraftRef.current = null;
      dispatchState({
        type: "restoreDraft",
        step: "trip",
        trip: stored.trip,
        packageId: stored.packageId,
      });
      setDraftHydrated(true);
      return;
    }

    if (capacityLoading) return;

    pendingDraftRef.current = null;
    const tripErrors = validateTrip(stored.trip, Date.now(), fleetCapacity);
    if (Object.keys(tripErrors).length > 0) {
      pendingVehicleRef.current = null;
      pendingRestoreSearchRef.current = false;
      dispatchState({
        type: "restoreDraft",
        step: "trip",
        trip: stored.trip,
        packageId: stored.packageId,
      });
      setDraftHydrated(true);
      return;
    }

    pendingVehicleRef.current = stored.vehicle ?? null;
    pendingRestoreSearchRef.current = true;
    dispatchState({
      type: "restoreDraft",
      step: "vehicle",
      trip: stored.trip,
      packageId: stored.packageId,
    });
    setDraftHydrated(true);
  }, [
    capacityLoading,
    draftHydrated,
    fleetCapacity,
    sessionStatus,
    sessionUserId,
  ]);

  const runVehicleSearch = useCallback(async () => {
    const requestId = searchRequestId.current + 1;
    searchRequestId.current = requestId;
    setSearchLoading(true);
    setSearchResult(null);
    setServerTripErrors(undefined);
    const query = buildVehicleSearchQuery(trip, packageId);
    try {
      const result = searchVehicles
        ? await searchVehicles(query)
        : await searchBookingVehiclesLive(query, locale);
      if (searchRequestId.current === requestId) {
        if (result.status === "error") {
          const mapped = mapTripFieldErrors(result.fieldErrors);
          if (Object.keys(mapped).length > 0) {
            setServerTripErrors(mapped);
            setSearchResult(null);
            setSearchLoading(false);
            dispatchState({ type: "back" });
            return;
          }
        }
        setSearchResult(result);
        setSearchLoading(false);
      }
    } catch {
      if (searchRequestId.current === requestId) {
        setSearchResult({
          status: "error",
          code: "SERVICE_UNAVAILABLE",
          errorCode: "NETWORK_ERROR",
        });
        setSearchLoading(false);
      }
    }
  }, [locale, packageId, searchVehicles, trip]);

  // Run a fresh live vehicle search after restoring a draft to the vehicle step.
  useEffect(() => {
    if (!pendingRestoreSearchRef.current || step !== "vehicle") return;
    pendingRestoreSearchRef.current = false;
    void runVehicleSearch();
  }, [runVehicleSearch, step]);

  // Re-apply a previously selected non-PII vehicle choice only when the fresh
  // live search confirms it is still available and capacity-eligible.
  useEffect(() => {
    const savedVehicle = pendingVehicleRef.current;
    if (!savedVehicle || searchLoading || !searchResult) return;
    if (step !== "vehicle") {
      pendingVehicleRef.current = null;
      return;
    }
    pendingVehicleRef.current = null;
    if (searchResult.status !== "ready") return;
    const matchedClass = searchResult.classes.find(
      (item) => item.id === savedVehicle.classId,
    );
    if (
      !matchedClass ||
      !matchedClass.available ||
      !matchedClass.eligibleForCapacity
    ) {
      return;
    }
    if (savedVehicle.kind === "model") {
      if (trip.timing !== "scheduled") return;
      const matchedModel = matchedClass.models.find(
        (model) => model.id === savedVehicle.modelId,
      );
      if (!matchedModel || !matchedModel.available) return;
      dispatchState({
        type: "selectVehicle",
        selection: savedVehicle,
        quote: {
          classId: matchedClass.id,
          className: matchedClass.localizedName,
          modelId: matchedModel.id,
          modelName: matchedModel.name,
          amount: matchedModel.amount,
          fareCents: matchedModel.fareCents,
          currency: matchedClass.currency,
          pricingKind: matchedClass.pricingKind,
        },
        available: matchedModel.available,
        eligibleForCapacity: matchedClass.eligibleForCapacity,
      });
      return;
    }
    dispatchState({
      type: "selectVehicle",
      selection: savedVehicle,
      quote: {
        classId: matchedClass.id,
        className: matchedClass.localizedName,
        amount: matchedClass.amount,
        fareCents: matchedClass.fareCents,
        currency: matchedClass.currency,
        pricingKind: matchedClass.pricingKind,
      },
      available: matchedClass.available,
      eligibleForCapacity: matchedClass.eligibleForCapacity,
    });
  }, [searchLoading, searchResult, step, trip.timing]);

  // Persist strictly non-PII draft state to sessionStorage only after initial
  // handoff/restore completes and auth state is settled.
  useEffect(() => {
    if (!draftHydrated) return;
    if (step === "confirmation" || confirmation !== null) {
      clearBookingDraft();
      return;
    }
    if (suppressSaveUntilEditRef.current) return;
    if (sessionStatus === "loading" || sessionStatus === "error") return;
    if (step === "trip" && isEmptyBookingDraft(trip, packageId)) {
      return;
    }
    saveBookingDraft({
      ownerUserId: sessionStatus === "authenticated" ? sessionUserId : null,
      step,
      trip,
      packageId,
      vehicle,
    });
  }, [
    confirmation,
    draftHydrated,
    packageId,
    sessionStatus,
    sessionUserId,
    step,
    trip,
    vehicle,
  ]);

  // Proactive read-only revalidation on entering review or retrying after an error.
  useEffect(() => {
    if (step !== "review" || revalidation.status !== "loading") return;
    if (!vehicle || !quote) return;
    const requestId = revalidationRequestId.current + 1;
    revalidationRequestId.current = requestId;
    let active = true;
    void revalidateService({
      trip,
      ...(packageId ? { packageId } : {}),
      vehicle,
      quote,
      ...(details ? { details } : {}),
    })
      .then((result) => {
        if (!active || revalidationRequestId.current !== requestId) return;
        dispatchState({ type: "revalidateResult", result });
      })
      .catch(() => {
        if (!active || revalidationRequestId.current !== requestId) return;
        dispatchState({
          type: "revalidateResult",
          result: { status: "error", errorCode: "NETWORK_ERROR" },
        });
      });
    return () => {
      active = false;
    };
  }, [
    details,
    packageId,
    quote,
    revalidateService,
    revalidation.status,
    step,
    trip,
    vehicle,
  ]);

  async function handleCreateHold() {
    if (holdCreating || holdCreateInFlight.current || step !== "review") return;
    if (!vehicle || !quote || !details) return;
    const revalidatedQuote =
      revalidation.status === "priceChanged"
        ? revalidation.updatedQuote
        : revalidation.status === "valid"
          ? revalidation.quote
          : undefined;
    if (!revalidatedQuote) return;
    if (revalidation.status === "priceChanged" && !revalidation.accepted) {
      return;
    }
    holdCreateInFlight.current = true;
    setHoldCreating(true);
    let action: Action | null = null;
    try {
      releaseActiveHold();
      const newHold = await createHoldService({
        trip,
        ...(packageId ? { packageId } : {}),
        vehicle,
        quote: revalidatedQuote,
        details,
        ...(access ? { access } : {}),
        expectedTotal: revalidatedQuote.amount,
        scope: corporate ? "corporate" : "personal",
        organizationId: corporate ? corporate.organizationId : null,
      });
      if (!mountedRef.current || stepRef.current !== "review") {
        void releaseHoldServiceRef.current(
          newHold.holdId,
          newHold.guestHoldToken,
          { keepalive: true },
        );
        return;
      }
      clearPendingPaymentAttempt();
      setReleaseError(null);
      activeHoldRef.current = {
        holdId: newHold.holdId,
        guestHoldToken: newHold.guestHoldToken,
      };
      currentHoldRef.current = activeHoldRef.current;
      action = { type: "holdCreated", hold: newHold };
    } catch (error) {
      if (mountedRef.current) {
        action = {
          type: "revalidateResult",
          result:
            error instanceof BookingHoldRejectedError
              ? error.result
              : { status: "error", errorCode: "NETWORK_ERROR" },
        };
      }
    } finally {
      holdCreateInFlight.current = false;
      if (mountedRef.current) {
        setHoldCreating(false);
      }
    }
    if (!action || !mountedRef.current) return;
    dispatch(action);
  }

  async function handleRenewHold() {
    if (
      renewingHold ||
      renewHoldInFlight.current ||
      !hold ||
      hold.status !== "expired"
    ) {
      return;
    }
    if (!vehicle || !quote || !details) return;
    renewHoldInFlight.current = true;
    setRenewingHold(true);
    let action: Action | null = null;
    try {
      const newHold = await createHoldService({
        trip,
        ...(packageId ? { packageId } : {}),
        vehicle,
        quote,
        details,
        ...(access ? { access } : {}),
        expectedTotal: quote.amount,
        scope: corporate ? "corporate" : "personal",
        organizationId: corporate ? corporate.organizationId : null,
      });
      if (
        !mountedRef.current ||
        stepRef.current !== "payment" ||
        currentHoldRef.current?.holdId !== hold.holdId
      ) {
        void releaseHoldServiceRef.current(
          newHold.holdId,
          newHold.guestHoldToken,
          { keepalive: true },
        );
        return;
      }
      clearPendingPaymentAttempt();
      setReleaseError(null);
      activeHoldRef.current = {
        holdId: newHold.holdId,
        guestHoldToken: newHold.guestHoldToken,
      };
      currentHoldRef.current = activeHoldRef.current;
      action = { type: "holdCreated", hold: newHold };
    } catch (error) {
      if (mountedRef.current) {
        action = {
          type: "renewalRejected",
          result:
            error instanceof BookingHoldRejectedError
              ? error.result
              : { status: "error", errorCode: "NETWORK_ERROR" },
        };
      }
    } finally {
      renewHoldInFlight.current = false;
      if (mountedRef.current) {
        setRenewingHold(false);
      }
    }
    if (!action || !mountedRef.current) return;
    dispatch(action);
  }

  function resolveCheckoutIdempotencyKey(holdId: string): string {
    if (pendingIdempotencyRef.current?.holdId === holdId) {
      return pendingIdempotencyRef.current.key;
    }
    const key = nextIdempotencyKey();
    pendingIdempotencyRef.current = { holdId, key };
    return key;
  }

  async function handleBackFromPayment() {
    if (releasingBack || paymentLocked || paymentInFlight.current) return;
    const current =
      activeHoldRef.current ??
      (hold?.status === "active"
        ? { holdId: hold.holdId, guestHoldToken: hold.guestHoldToken }
        : null);
    if (!current) {
      setReleaseError(null);
      dispatchState({ type: "back" });
      return;
    }
    setReleaseError(null);
    setReleasingBack(true);
    try {
      const outcome = await releaseHoldServiceRef.current(
        current.holdId,
        current.guestHoldToken,
        { keepalive: true },
      );
      if (outcome === "payment_in_progress") {
        // Keep activeHoldRef and pendingIdempotencyRef intact while payment is in flight.
        setCanCheckPaymentStatus(
          Boolean(
            pendingIdempotencyRef.current && lastPaymentAttemptRef.current,
          ),
        );
        dispatchState({
          type: "paymentPending",
          errorCode: "PAYMENT_IN_PROGRESS",
        });
        return;
      }
      if (outcome === "failed") {
        // Retryable transport/server error: keep the hold and idempotency context intact.
        setReleaseError(labels.errors.networkError);
        return;
      }
      activeHoldRef.current = null;
      clearPendingPaymentAttempt();
      dispatchState({ type: "back" });
    } finally {
      setReleasingBack(false);
    }
  }

  async function handlePay(
    outcome: SimulatedPaymentOutcome,
    paymentMethod?: SubmitSimulatedPaymentInput["paymentMethod"],
  ) {
    if (
      paymentInFlight.current ||
      payment === "processing" ||
      payment === "reconciliationPending"
    ) {
      return;
    }
    if (!hold || hold.status !== "active") return;
    setReleaseError(null);
    lastPaymentAttemptRef.current = { outcome, paymentMethod };
    paymentInFlight.current = true;
    dispatch({ type: "paymentStart" });
    const idempotencyKey = resolveCheckoutIdempotencyKey(hold.holdId);
    let action: Action;
    let shouldSyncHold = false;
    try {
      const result = await payService({
        holdId: hold.holdId,
        idempotencyKey,
        outcome,
        guestHoldToken: hold.guestHoldToken,
        paymentMethod,
      });
      paymentInFlight.current = false;
      if (result.status === "paid") {
        clearPendingPaymentAttempt();
        action = {
          type: "paymentConfirmed",
          confirmation: {
            ...result.booking,
            trip: {
              ...result.booking.trip,
              passengers: trip.passengers,
              luggage: trip.luggage,
            },
          },
        };
      } else if (result.status === "pending") {
        // Preserve pendingIdempotencyRef so status check / retry reuses the exact same key.
        setCanCheckPaymentStatus(
          Boolean(
            pendingIdempotencyRef.current && lastPaymentAttemptRef.current,
          ),
        );
        action = {
          type: "paymentPending",
          errorCode: result.errorCode,
          reconciliationRequired: result.reconciliationRequired,
        };
      } else if (result.status === "failed") {
        if (result.isNetworkError) {
          setCanCheckPaymentStatus(
            Boolean(
              pendingIdempotencyRef.current && lastPaymentAttemptRef.current,
            ),
          );
          action = {
            type: "paymentPending",
            errorCode: result.errorCode ?? "NETWORK_ERROR",
          };
        } else {
          clearPendingPaymentAttempt();
          shouldSyncHold = result.errorCode === "PAYMENT_FAILED";
          action = {
            type: "paymentFailed",
            errorCode: result.errorCode,
            ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
          };
        }
      } else if (result.status === "cancelled") {
        clearPendingPaymentAttempt();
        shouldSyncHold = true;
        action = {
          type: "paymentCancelled",
          errorCode: result.errorCode,
        };
      } else {
        clearPendingPaymentAttempt();
        action = { type: "paymentExpired", errorCode: result.errorCode };
      }
    } catch {
      paymentInFlight.current = false;
      // Preserve pendingIdempotencyRef on unexpected/network error so retries reuse the same key safely.
      setCanCheckPaymentStatus(
        Boolean(pendingIdempotencyRef.current && lastPaymentAttemptRef.current),
      );
      action = { type: "paymentPending", errorCode: "NETWORK_ERROR" };
    }
    if (shouldSyncHold) {
      setIsSyncingHold(true);
    }
    dispatch(action);
    if (shouldSyncHold) {
      void refreshHoldAfterOutcome(hold.holdId, hold.guestHoldToken);
    }
  }
  function handleCheckPaymentStatus() {
    const attempt = lastPaymentAttemptRef.current;
    if (!pendingIdempotencyRef.current || !attempt) return;
    void handlePay(attempt.outcome, attempt.paymentMethod);
  }

  return {
    session,
    step,
    trip,
    packageId,
    vehicle,
    quote,
    details,
    access,
    revalidation,
    hold,
    payment,
    paymentErrorCode,
    paymentFieldErrors,
    confirmation,
    corporate,
    paymentLocked,
    searchLoading,
    searchResult,
    serverTripErrors,
    holdCreating,
    renewingHold,
    releasingBack,
    releaseError,
    isSyncingHold,
    canCheckPaymentStatus,
    dispatch,
    runVehicleSearch,
    handleCreateHold,
    handleRenewHold,
    handleBackFromPayment,
    handlePay,
    handleCheckPaymentStatus,
  };
}
