"use client";

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useOptionalAuthSession } from "@/features/auth";
import { splitPackageRoute } from "@/lib/api/packages";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  createBookingHoldLive,
  mapTripFieldErrors,
  releaseBookingHoldLive,
  restoreBookingHoldLive,
  revalidateBookingLive,
  searchBookingVehiclesLive,
  submitBookingPaymentLive,
  syncBookingHoldLive,
} from "../model/booking-api-adapter";
import type { Field, FleetCapacity, TripIssue } from "../model/cairo-schedule";
import { validateTrip } from "../model/cairo-schedule";
import {
  clearBookingDraft,
  clearBookingDraftDataset,
  isEmptyBookingDraft,
  loadBookingDraft,
  peekBookingDraftStep,
  saveBookingDraft,
  type PersistedBookingDraft,
  type PersistedBookingStep,
} from "../model/draft-storage";
import {
  BookingHoldRejectedError,
  type CreateBookingHoldService,
  type ReleaseBookingHoldService,
  type RestoreBookingHoldService,
  type RevalidateBookingService,
  type RevalidationResult,
  type SimulatedPaymentOutcome,
  type SubmitSimulatedPaymentInput,
  type SubmitSimulatedPaymentService,
  type SyncBookingHoldService,
} from "../model/checkout";
import {
  consumeBookingHandoff,
  hasPendingBookingHandoff,
  type PackageId,
} from "../model/handoff";
import { emptyDetails, issues, type Details } from "../model/identity";
import {
  initialJourney,
  journeyReducer,
  type Action,
  type CorporateContext,
  type Timing,
  type Trip,
  type VehicleQuote,
} from "../model/journey";
import {
  buildVehicleSearchQuery,
  type VehicleSearchResult,
  type VehicleSearchService,
  type VehicleSelection,
} from "../model/vehicle-search";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Partial<Record<PackageId, string>>;

export type BookingRestoreNoticeKind =
  | "detailsPrivacy"
  | "passengerPrivacy"
  | "guestPaymentPrivacy"
  | "holdExpired"
  | "holdReleased"
  | "holdNotFound"
  | "holdAlreadyConsumed"
  | "holdRestoreError";

export interface BookingRestoreNotice {
  kind: BookingRestoreNoticeKind;
  variant: "info" | "warning" | "danger";
}

const subscribeNoop = () => () => {};

function readInitialDraftStepHint(): PersistedBookingStep | null {
  if (hasPendingBookingHandoff()) {
    return null;
  }
  return peekBookingDraftStep();
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function matchVehicleFromSearch(
  result: VehicleSearchResult,
  savedVehicle: VehicleSelection | undefined,
  timing: Timing,
): { selection: VehicleSelection; quote: VehicleQuote } | null {
  if (!savedVehicle || result.status !== "ready") {
    return null;
  }
  const matchedClass = result.classes.find(
    (item) => item.id === savedVehicle.classId,
  );
  if (
    !matchedClass ||
    !matchedClass.available ||
    !matchedClass.eligibleForCapacity
  ) {
    return null;
  }
  if (savedVehicle.kind === "model") {
    if (timing !== "scheduled") {
      return null;
    }
    const matchedModel = matchedClass.models.find(
      (model) => model.id === savedVehicle.modelId,
    );
    if (!matchedModel || !matchedModel.available) {
      return null;
    }
    return {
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
    };
  }
  return {
    selection: savedVehicle,
    quote: {
      classId: matchedClass.id,
      className: matchedClass.localizedName,
      amount: matchedClass.amount,
      fareCents: matchedClass.fareCents,
      currency: matchedClass.currency,
      pricingKind: matchedClass.pricingKind,
    },
  };
}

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
    restoreHold?: RestoreBookingHoldService;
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
  const restoreHoldService = services.restoreHold ?? restoreBookingHoldLive;
  const payService = services.pay ?? submitBookingPaymentLive;
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<VehicleSearchResult | null>(
    null,
  );
  const [serverTripErrors, setServerTripErrors] = useState<
    Partial<Record<Field, TripIssue>> | undefined
  >(undefined);
  const [restoreNotice, setRestoreNotice] =
    useState<BookingRestoreNotice | null>(null);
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
  const needsVehicleSearchOnBackRef = useRef(false);
  const suppressSaveUntilEditRef = useRef(false);
  const prevAuthStatusRef = useRef(session?.status ?? null);

  const initialDraftStepHint =
    useSyncExternalStore<PersistedBookingStep | null>(
      subscribeNoop,
      readInitialDraftStepHint,
      () => null,
    );
  const [draftHydrated, setDraftHydrated] = useState(false);
  const isRestoringDraft = !draftHydrated && initialDraftStepHint !== null;
  const restoringStep: PersistedBookingStep | null = isRestoringDraft
    ? initialDraftStepHint
    : null;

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
        needsVehicleSearchOnBackRef.current = false;
        setRestoreNotice(null);
        clearBookingDraft();
      }
      if (
        action.type === "next" ||
        action.type === "back" ||
        action.type === "editTrip" ||
        action.type === "changeVehicle" ||
        action.type === "editDetails" ||
        action.type === "openGateway" ||
        action.type === "hydrate" ||
        action.type === "clearPackage" ||
        action.type === "holdCreated" ||
        action.type === "paymentStart"
      ) {
        setRestoreNotice(null);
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

  // Preserve holds across browser reloads (do NOT destroy holds on pagehide);
  // keep bfcache pageshow synchronization for active payment holds.
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (stepRef.current !== "payment") return;
      const current = currentHoldRef.current;
      if (!current) return;
      void refreshHoldAfterOutcome(current.holdId, current.guestHoldToken);
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [refreshHoldAfterOutcome]);

  // Hydrate authenticated Single Identity session into the booking draft, and
  // explicitly release any active hold + clear stored draft on Sign-Out.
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
        if (
          activeHoldRef.current &&
          !paymentLocked &&
          !paymentInFlight.current
        ) {
          releaseActiveHold();
        }
        clearBookingDraft();
      }
      dispatchState({ type: "clearSessionAccess" });
    }
  }, [paymentLocked, releaseActiveHold, session?.status, session?.user, step]);

  // Consume any one-shot in-memory handoff from homepage search bar or package
  // cards first (always overrides stored drafts), otherwise stage a stored
  // non-PII sessionStorage draft for validation and restoration.
  useEffect(() => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;

    const handoff = consumeBookingHandoff();
    if (handoff) {
      pendingDraftRef.current = null;
      needsVehicleSearchOnBackRef.current = false;
      clearBookingDraft();
      const packageRoute =
        handoff.kind === "package"
          ? splitPackageRoute(packageLabels?.[handoff.packageId] ?? "")
          : undefined;
      dispatchState({
        type: "hydrate",
        handoff,
        ...(packageRoute
          ? {
              packagePickup: packageRoute.pickup,
              packageDestination: packageRoute.destination,
            }
          : {}),
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraftHydrated(true);
      return;
    }

    const stored = loadBookingDraft();
    if (!stored) {
      clearBookingDraftDataset();
      setDraftHydrated(true);
      return;
    }
    pendingDraftRef.current = stored;
  }, [packageLabels]);

  const sessionStatus = session?.status ?? null;
  const sessionUser = session?.status === "authenticated" ? session.user : null;
  const sessionUserId = sessionUser?.id ?? null;
  const sessionMemberships = session?.memberships;

  // Finalize exact step & hold restoration once session status and fleet
  // capacity are ready. Keeps `isRestoringDraft` true until all required
  // search/revalidation/hold requests settle so zero Step 1 flash occurs.
  useEffect(() => {
    if (draftHydrated) return;
    const stored = pendingDraftRef.current;
    if (!stored) return;
    if (sessionStatus === "loading") return;
    if (stored.step !== "trip" && capacityLoading) return;

    let cancelled = false;
    const controller = new AbortController();

    const finishRestore = () => {
      if (cancelled) return;
      pendingDraftRef.current = null;
      clearBookingDraftDataset();
      setDraftHydrated(true);
    };

    const resolveCorporateContext = (
      scope: "personal" | "corporate",
      organizationId: string | null,
    ): CorporateContext | null => {
      if (scope !== "corporate" || !organizationId) return null;
      const membership = sessionMemberships?.find(
        (item) => item.organizationId === organizationId,
      );
      return membership
        ? {
            organizationId: membership.organizationId,
            organizationName: membership.organizationName,
          }
        : null;
    };

    const buildCustomerAccess = () =>
      sessionUser
        ? {
            kind: "customer" as const,
            email: sessionUser.email,
            fullName: sessionUser.fullName,
            phone: sessionUser.phone,
          }
        : null;

    const buildCustomerDetails = (bookingForOther: boolean): Details => ({
      ...emptyDetails,
      name: sessionUser?.fullName ?? "",
      phone: sessionUser?.phone ?? "",
      email: sessionUser?.email ?? "",
      other: bookingForOther,
    });

    const runRestoreSearch = async (
      tripToSearch: Trip,
      pkgId?: PackageId,
    ): Promise<VehicleSearchResult> => {
      const query = buildVehicleSearchQuery(tripToSearch, pkgId);
      try {
        return searchVehicles
          ? await searchVehicles(query)
          : await searchBookingVehiclesLive(query, locale, controller.signal);
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        return {
          status: "error",
          code: "SERVICE_UNAVAILABLE",
          errorCode: "NETWORK_ERROR",
        };
      }
    };

    const runRestoreRevalidate = async (input: {
      trip: Trip;
      packageId?: PackageId;
      vehicle: VehicleSelection;
      quote: VehicleQuote;
      details: Details;
    }): Promise<RevalidationResult> => {
      try {
        return await revalidateService(input);
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        return { status: "error", errorCode: "NETWORK_ERROR" };
      }
    };

    const restore = async () => {
      const currentUserId =
        sessionStatus === "authenticated" ? sessionUserId : null;
      if (
        (sessionStatus === "error" && stored.ownerUserId !== null) ||
        stored.ownerUserId !== currentUserId
      ) {
        clearBookingDraft();
        finishRestore();
        return;
      }

      if (stored.step === "trip") {
        dispatchState({
          type: "restoreDraft",
          step: "trip",
          trip: stored.trip,
          packageId: stored.packageId,
        });
        finishRestore();
        return;
      }

      const tripErrors = validateTrip(stored.trip, Date.now(), fleetCapacity);
      if (Object.keys(tripErrors).length > 0) {
        dispatchState({
          type: "restoreDraft",
          step: "trip",
          trip: stored.trip,
          packageId: stored.packageId,
        });
        finishRestore();
        return;
      }

      const bookingForOther = Boolean(stored.bookingForOther);
      const customerAccess = buildCustomerAccess();

      // Payment step restoration
      if (stored.step === "payment") {
        if (customerAccess && stored.activeHold?.holdId) {
          let holdResult;
          try {
            holdResult = await restoreHoldService(
              stored.activeHold.holdId,
              locale,
              controller.signal,
            );
          } catch (error) {
            if (isAbortError(error)) return;
            holdResult = {
              status: "network_error" as const,
              errorCode: "NETWORK_ERROR",
            };
          }
          if (cancelled) return;

          if (holdResult.status === "active") {
            const matchedCorporate = resolveCorporateContext(
              holdResult.snapshot.scope,
              holdResult.snapshot.organizationId,
            );
            needsVehicleSearchOnBackRef.current = true;
            activeHoldRef.current = {
              holdId: holdResult.hold.holdId,
              guestHoldToken: null,
            };
            currentHoldRef.current = activeHoldRef.current;
            dispatchState({
              type: "restoreDraft",
              step: "payment",
              trip: holdResult.snapshot.trip,
              packageId: holdResult.snapshot.packageId ?? stored.packageId,
              vehicle: holdResult.snapshot.vehicle,
              quote: holdResult.snapshot.quote,
              access: customerAccess,
              details: holdResult.snapshot.details,
              revalidation: {
                status: "valid",
                quote: holdResult.snapshot.quote,
              },
              hold: {
                status: "active",
                holdId: holdResult.hold.holdId,
                quote: holdResult.hold.quote,
                expiresAt: holdResult.hold.expiresAt,
                guestHoldToken: null,
                quotedFareCents: holdResult.hold.quotedFareCents,
                scope: holdResult.hold.scope,
                organizationId: holdResult.hold.organizationId,
              },
              corporate: matchedCorporate,
            });
            finishRestore();
            return;
          }

          if (holdResult.status === "consumed") {
            suppressSaveUntilEditRef.current = true;
            clearBookingDraft();
            setRestoreNotice({
              kind: "holdAlreadyConsumed",
              variant: "info",
            });
            dispatchState({
              type: "restoreDraft",
              step: "trip",
              trip: initialJourney.draft.trip,
              packageId: undefined,
              vehicle: undefined,
              quote: undefined,
              hold: null,
            });
            finishRestore();
            return;
          }

          const notice: BookingRestoreNotice =
            holdResult.status === "expired"
              ? { kind: "holdExpired", variant: "warning" }
              : holdResult.status === "released"
                ? { kind: "holdReleased", variant: "warning" }
                : holdResult.status === "not_found"
                  ? { kind: "holdNotFound", variant: "warning" }
                  : { kind: "holdRestoreError", variant: "danger" };

          if (
            (holdResult.status === "expired" ||
              holdResult.status === "released") &&
            holdResult.snapshot
          ) {
            const snap = holdResult.snapshot;
            const matchedCorporate = resolveCorporateContext(
              snap.scope,
              snap.organizationId,
            );
            needsVehicleSearchOnBackRef.current = true;
            const canReview = !Object.values(issues(snap.details)).some(
              Boolean,
            );
            if (canReview) {
              const revalidationResult = await runRestoreRevalidate({
                trip: snap.trip,
                ...(snap.packageId ? { packageId: snap.packageId } : {}),
                vehicle: snap.vehicle,
                quote: snap.quote,
                details: snap.details,
              });
              if (cancelled) return;
              setRestoreNotice(notice);
              dispatchState({
                type: "restoreDraft",
                step: "review",
                trip: snap.trip,
                packageId: snap.packageId ?? stored.packageId,
                vehicle: snap.vehicle,
                quote: snap.quote,
                access: customerAccess,
                details: snap.details,
                revalidationResult,
                hold: null,
                corporate: matchedCorporate,
              });
              finishRestore();
              return;
            }
            setRestoreNotice(notice);
            dispatchState({
              type: "restoreDraft",
              step: "details",
              trip: snap.trip,
              packageId: snap.packageId ?? stored.packageId,
              vehicle: snap.vehicle,
              quote: snap.quote,
              access: customerAccess,
              details: snap.details,
              hold: null,
              corporate: matchedCorporate,
            });
            finishRestore();
            return;
          }

          // Expired/not_found/network_error without snapshot: refresh search
          // and fall back cleanly to review (if details complete) or details.
          let fallbackSearch: VehicleSearchResult;
          try {
            fallbackSearch = await runRestoreSearch(
              stored.trip,
              stored.packageId,
            );
          } catch (error) {
            if (isAbortError(error)) return;
            fallbackSearch = {
              status: "error",
              code: "SERVICE_UNAVAILABLE",
              errorCode: "NETWORK_ERROR",
            };
          }
          if (cancelled) return;
          setSearchResult(fallbackSearch);
          const matched = matchVehicleFromSearch(
            fallbackSearch,
            stored.vehicle,
            stored.trip.timing,
          );
          if (!matched) {
            setRestoreNotice(notice);
            dispatchState({
              type: "restoreDraft",
              step: "vehicle",
              trip: stored.trip,
              packageId: stored.packageId,
              hold: null,
            });
            finishRestore();
            return;
          }
          const customerDetails = buildCustomerDetails(bookingForOther);
          const canReview =
            !bookingForOther &&
            !Object.values(issues(customerDetails)).some(Boolean);
          if (canReview) {
            const revalidationResult = await runRestoreRevalidate({
              trip: stored.trip,
              ...(stored.packageId ? { packageId: stored.packageId } : {}),
              vehicle: matched.selection,
              quote: matched.quote,
              details: customerDetails,
            });
            if (cancelled) return;
            setRestoreNotice(notice);
            dispatchState({
              type: "restoreDraft",
              step: "review",
              trip: stored.trip,
              packageId: stored.packageId,
              vehicle: matched.selection,
              quote: matched.quote,
              access: customerAccess,
              details: customerDetails,
              revalidationResult,
              hold: null,
            });
            finishRestore();
            return;
          }
          setRestoreNotice(notice);
          dispatchState({
            type: "restoreDraft",
            step: "details",
            trip: stored.trip,
            packageId: stored.packageId,
            vehicle: matched.selection,
            quote: matched.quote,
            access: customerAccess,
            details: customerDetails,
            hold: null,
          });
          finishRestore();
          return;
        }

        // Guest payment reload (no guestHoldToken persisted) -> fall back to details
        let guestSearch: VehicleSearchResult;
        try {
          guestSearch = await runRestoreSearch(stored.trip, stored.packageId);
        } catch (error) {
          if (isAbortError(error)) return;
          guestSearch = {
            status: "error",
            code: "SERVICE_UNAVAILABLE",
            errorCode: "NETWORK_ERROR",
          };
        }
        if (cancelled) return;
        if (guestSearch.status === "error") {
          const mapped = mapTripFieldErrors(guestSearch.fieldErrors);
          if (Object.keys(mapped).length > 0) {
            setServerTripErrors(mapped);
            dispatchState({
              type: "restoreDraft",
              step: "trip",
              trip: stored.trip,
              packageId: stored.packageId,
            });
            finishRestore();
            return;
          }
        }
        setSearchResult(guestSearch);
        const matched = matchVehicleFromSearch(
          guestSearch,
          stored.vehicle,
          stored.trip.timing,
        );
        if (!matched) {
          dispatchState({
            type: "restoreDraft",
            step: "vehicle",
            trip: stored.trip,
            packageId: stored.packageId,
          });
          finishRestore();
          return;
        }
        setRestoreNotice({
          kind: customerAccess ? "holdNotFound" : "guestPaymentPrivacy",
          variant: "warning",
        });
        dispatchState({
          type: "restoreDraft",
          step: "details",
          trip: stored.trip,
          packageId: stored.packageId,
          vehicle: matched.selection,
          quote: matched.quote,
          access: customerAccess ?? { kind: "guest" },
          details: customerAccess
            ? buildCustomerDetails(bookingForOther)
            : { ...emptyDetails, other: bookingForOther },
          hold: null,
        });
        finishRestore();
        return;
      }

      // vehicle | gateway | details | review: refresh live search/quote first
      let freshSearch: VehicleSearchResult;
      try {
        freshSearch = await runRestoreSearch(stored.trip, stored.packageId);
      } catch (error) {
        if (isAbortError(error)) return;
        freshSearch = {
          status: "error",
          code: "SERVICE_UNAVAILABLE",
          errorCode: "NETWORK_ERROR",
        };
      }
      if (cancelled) return;

      if (freshSearch.status === "error") {
        const mapped = mapTripFieldErrors(freshSearch.fieldErrors);
        if (Object.keys(mapped).length > 0) {
          setServerTripErrors(mapped);
          dispatchState({
            type: "restoreDraft",
            step: "trip",
            trip: stored.trip,
            packageId: stored.packageId,
          });
          finishRestore();
          return;
        }
      }

      setSearchResult(freshSearch);
      const matched = matchVehicleFromSearch(
        freshSearch,
        stored.vehicle,
        stored.trip.timing,
      );

      if (stored.step === "vehicle" || !matched) {
        dispatchState({
          type: "restoreDraft",
          step: "vehicle",
          trip: stored.trip,
          packageId: stored.packageId,
          ...(matched
            ? { vehicle: matched.selection, quote: matched.quote }
            : {}),
        });
        finishRestore();
        return;
      }

      if (stored.step === "gateway") {
        if (customerAccess) {
          dispatchState({
            type: "restoreDraft",
            step: "details",
            trip: stored.trip,
            packageId: stored.packageId,
            vehicle: matched.selection,
            quote: matched.quote,
            access: customerAccess,
            details: buildCustomerDetails(bookingForOther),
          });
        } else {
          dispatchState({
            type: "restoreDraft",
            step: "gateway",
            trip: stored.trip,
            packageId: stored.packageId,
            vehicle: matched.selection,
            quote: matched.quote,
          });
        }
        finishRestore();
        return;
      }

      if (stored.step === "details") {
        if (customerAccess) {
          if (bookingForOther) {
            setRestoreNotice({ kind: "passengerPrivacy", variant: "info" });
          }
          dispatchState({
            type: "restoreDraft",
            step: "details",
            trip: stored.trip,
            packageId: stored.packageId,
            vehicle: matched.selection,
            quote: matched.quote,
            access: customerAccess,
            details: buildCustomerDetails(bookingForOther),
          });
          finishRestore();
          return;
        }
        if (stored.accessKind === "guest") {
          setRestoreNotice({ kind: "detailsPrivacy", variant: "info" });
          dispatchState({
            type: "restoreDraft",
            step: "details",
            trip: stored.trip,
            packageId: stored.packageId,
            vehicle: matched.selection,
            quote: matched.quote,
            access: { kind: "guest" },
            details: { ...emptyDetails, other: bookingForOther },
          });
          finishRestore();
          return;
        }
        dispatchState({
          type: "restoreDraft",
          step: "gateway",
          trip: stored.trip,
          packageId: stored.packageId,
          vehicle: matched.selection,
          quote: matched.quote,
        });
        finishRestore();
        return;
      }

      // stored.step === "review"
      if (customerAccess) {
        const customerDetails = buildCustomerDetails(bookingForOther);
        const canEnterReview =
          !bookingForOther &&
          !Object.values(issues(customerDetails)).some(Boolean);
        if (canEnterReview) {
          const revalidationResult = await runRestoreRevalidate({
            trip: stored.trip,
            ...(stored.packageId ? { packageId: stored.packageId } : {}),
            vehicle: matched.selection,
            quote: matched.quote,
            details: customerDetails,
          });
          if (cancelled) return;
          dispatchState({
            type: "restoreDraft",
            step: "review",
            trip: stored.trip,
            packageId: stored.packageId,
            vehicle: matched.selection,
            quote: matched.quote,
            access: customerAccess,
            details: customerDetails,
            revalidationResult,
          });
          finishRestore();
          return;
        }
        setRestoreNotice({
          kind: bookingForOther ? "passengerPrivacy" : "detailsPrivacy",
          variant: "info",
        });
        dispatchState({
          type: "restoreDraft",
          step: "details",
          trip: stored.trip,
          packageId: stored.packageId,
          vehicle: matched.selection,
          quote: matched.quote,
          access: customerAccess,
          details: customerDetails,
        });
        finishRestore();
        return;
      }

      if (stored.accessKind === "guest") {
        setRestoreNotice({ kind: "detailsPrivacy", variant: "info" });
        dispatchState({
          type: "restoreDraft",
          step: "details",
          trip: stored.trip,
          packageId: stored.packageId,
          vehicle: matched.selection,
          quote: matched.quote,
          access: { kind: "guest" },
          details: { ...emptyDetails, other: bookingForOther },
        });
        finishRestore();
        return;
      }

      dispatchState({
        type: "restoreDraft",
        step: "gateway",
        trip: stored.trip,
        packageId: stored.packageId,
        vehicle: matched.selection,
        quote: matched.quote,
      });
      finishRestore();
    };

    void restore();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    capacityLoading,
    draftHydrated,
    fleetCapacity,
    locale,
    restoreHoldService,
    revalidateService,
    searchVehicles,
    sessionMemberships,
    sessionStatus,
    sessionUser,
    sessionUserId,
  ]);

  const runVehicleSearch = useCallback(async () => {
    const requestId = searchRequestId.current + 1;
    searchRequestId.current = requestId;
    needsVehicleSearchOnBackRef.current = false;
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

  // If the user restored directly into payment/review via server hold snapshot
  // and then navigates back to vehicle selection, load the live vehicle list.
  useEffect(() => {
    if (!draftHydrated) return;
    if (
      needsVehicleSearchOnBackRef.current &&
      step === "vehicle" &&
      !searchLoading &&
      searchResult === null
    ) {
      needsVehicleSearchOnBackRef.current = false;
      void runVehicleSearch();
    }
  }, [draftHydrated, runVehicleSearch, searchLoading, searchResult, step]);

  // Persist strictly non-PII draft state to sessionStorage only after initial
  // handoff/restore completes and auth state is settled.
  const bookingForOther = Boolean(details?.other);
  const accessKind = access?.kind ?? null;
  const persistedHoldId =
    step === "payment" &&
    sessionStatus === "authenticated" &&
    accessKind === "customer" &&
    hold &&
    (hold.status === "active" || hold.status === "expired")
      ? hold.holdId
      : null;
  const persistedHoldExpiresAt =
    persistedHoldId && hold ? new Date(hold.expiresAt).toISOString() : null;

  useEffect(() => {
    if (!draftHydrated) return;
    if (step === "confirmation" || confirmation !== null) {
      clearBookingDraft();
      return;
    }
    if (suppressSaveUntilEditRef.current) return;
    if (step === "trip" && isEmptyBookingDraft(trip, packageId)) {
      clearBookingDraft();
      return;
    }
    if (sessionStatus === "loading" || sessionStatus === "error") return;
    saveBookingDraft({
      ownerUserId: sessionStatus === "authenticated" ? sessionUserId : null,
      step,
      trip,
      packageId,
      vehicle,
      bookingForOther,
      accessKind,
      activeHold:
        persistedHoldId && persistedHoldExpiresAt
          ? { holdId: persistedHoldId, expiresAt: persistedHoldExpiresAt }
          : null,
    });
  }, [
    accessKind,
    bookingForOther,
    confirmation,
    draftHydrated,
    packageId,
    persistedHoldExpiresAt,
    persistedHoldId,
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
      setRestoreNotice(null);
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
      setRestoreNotice(null);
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
    isRestoringDraft,
    restoringStep,
    restoreNotice,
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
