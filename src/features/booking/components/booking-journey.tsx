"use client";

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Building2,
  CalendarDays,
  Check,
  Clock,
  Flag,
  Luggage,
  MapPin,
  Route,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BookingSummary, MobileSummaryBar } from "./booking-summary";
import { useOptionalAuthSession, type AuthLabels } from "@/features/auth";
import { Gateway } from "./gateway";
import { PassengerDetails } from "./passenger-details";
import { ReviewStep } from "./review-step";
import { PaymentStep } from "./payment-step";
import { ConfirmationStep } from "./confirmation-step";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  createBookingHoldLive,
  mapBookingErrorCode,
  releaseBookingHoldLive,
  revalidateBookingLive,
  searchBookingVehiclesLive,
  submitBookingPaymentLive,
  syncBookingHoldLive,
} from "../model/booking-api-adapter";
import { consumeBookingHandoff, type PackageId } from "../model/handoff";
import {
  activeFields,
  initialJourney,
  journeyReducer,
  steps,
  validateTrip,
  type Action,
  type Field,
} from "../model/journey";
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
import {
  buildVehicleSearchQuery,
  type VehicleSearchResult,
  type VehicleSearchService,
} from "../model/vehicle-search";
import { VehicleSelectionStep } from "./vehicle-selection-step";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Record<PackageId, string>;

const subscribe = () => () => {};
const controls = {
  pickup: { type: "text" },
  destination: { type: "text" },
  date: { type: "date" },
  time: { type: "time" },
  hours: { type: "number", step: "any" },
  passengers: { type: "number", min: 1 },
  luggage: { type: "number", min: 0 },
} satisfies Record<Field, React.ComponentProps<"input">>;

const fieldIcons: Record<Field, LucideIcon> = {
  pickup: MapPin,
  destination: Flag,
  hours: Clock,
  date: CalendarDays,
  time: Clock,
  passengers: Users,
  luggage: Luggage,
};

let paymentKeySequence = 0;

function nextIdempotencyKey() {
  paymentKeySequence += 1;
  const suffix = `${Date.now()}-${paymentKeySequence}`;
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `pay-${crypto.randomUUID()}-${suffix}`;
  }
  return `pay-${suffix}`;
}

export function BookingJourney({
  authLabels,
  labels,
  locale = "en",
  packageLabels,
  searchVehicles,
  services = {},
}: {
  authLabels: AuthLabels;
  labels: Labels;
  locale?: AppLocale;
  packageLabels?: PackageLabels;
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
  const [attempted, setAttempted] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<VehicleSearchResult | null>(
    null,
  );
  const [holdCreating, setHoldCreating] = useState(false);
  const [renewingHold, setRenewingHold] = useState(false);
  const [releasingBack, setReleasingBack] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [isSyncingHold, setIsSyncingHold] = useState(false);
  const [canCheckPaymentStatus, setCanCheckPaymentStatus] = useState(false);
  const searchRequestId = useRef(0);
  const revalidationRequestId = useRef(0);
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
        if (synced.status === "expired") {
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

  // Hydrate authenticated Single Identity session into the booking draft without clobbering edits.
  useEffect(() => {
    if (session?.status !== "authenticated" || !session.user) return;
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
  }, [session?.status, session?.user, step]);

  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  // Consume any one-shot in-memory handoff from homepage search bar or package cards.
  useEffect(() => {
    const handoff = consumeBookingHandoff();
    if (!handoff) return;
    dispatchState({
      type: "hydrate",
      handoff,
      packageDestination:
        handoff.kind === "package"
          ? packageLabels?.[handoff.packageId]
          : undefined,
    });
  }, [packageLabels]);

  const runVehicleSearch = useCallback(async () => {
    const requestId = searchRequestId.current + 1;
    searchRequestId.current = requestId;
    setSearchLoading(true);
    setSearchResult(null);
    const query = buildVehicleSearchQuery(trip, packageId);
    try {
      const result = searchVehicles
        ? await searchVehicles(query)
        : await searchBookingVehiclesLive(query, locale);
      if (searchRequestId.current === requestId) {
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
    if (holdCreating || step !== "review") return;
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
    setHoldCreating(true);
    let action: Action;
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
      clearPendingPaymentAttempt();
      setReleaseError(null);
      activeHoldRef.current = {
        holdId: newHold.holdId,
        guestHoldToken: newHold.guestHoldToken,
      };
      currentHoldRef.current = activeHoldRef.current;
      action = { type: "holdCreated", hold: newHold };
    } catch (error) {
      action = {
        type: "revalidateResult",
        result:
          error instanceof BookingHoldRejectedError
            ? error.result
            : { status: "error", errorCode: "NETWORK_ERROR" },
      };
    }
    setHoldCreating(false);
    dispatch(action);
  }

  async function handleRenewHold() {
    if (renewingHold || !hold || hold.status !== "expired") return;
    if (!vehicle || !quote || !details) return;
    setRenewingHold(true);
    let action: Action;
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
      clearPendingPaymentAttempt();
      setReleaseError(null);
      activeHoldRef.current = {
        holdId: newHold.holdId,
        guestHoldToken: newHold.guestHoldToken,
      };
      currentHoldRef.current = activeHoldRef.current;
      action = { type: "holdCreated", hold: newHold };
    } catch (error) {
      action = {
        type: "renewalRejected",
        result:
          error instanceof BookingHoldRejectedError
            ? error.result
            : { status: "error", errorCode: "NETWORK_ERROR" },
      };
    }
    setRenewingHold(false);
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

  const fields = activeFields(trip);
  const errors = validateTrip(trip);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current !== step) heading.current?.focus();
    previous.current = step;
  }, [step]);

  function renderTripField(field: Field) {
    const id = "trip-" + field;
    const issue = attempted && errors[field];
    const error = issue ? labels[issue] : undefined;
    const Icon = fieldIcons[field];
    return (
      <FormField
        key={field}
        id={id}
        label={labels[field]}
        error={error}
        required
        className="min-w-0"
      >
        <Input
          {...controls[field]}
          {...getFieldA11yProps(id, { error })}
          className="min-w-0"
          required
          surface="dark"
          error={!!error}
          startAdornment={<Icon aria-hidden="true" className="size-4" />}
          value={trip[field]}
          onChange={(event) =>
            dispatch({
              type: "edit",
              changes: { [field]: event.target.value },
            })
          }
        />
      </FormField>
    );
  }

  function renderStep() {
    if (step === "trip") {
      const routeFields = fields.filter(
        (field) =>
          field === "pickup" || field === "destination" || field === "hours",
      );
      const scheduleFields = fields.filter(
        (field) => field === "date" || field === "time",
      );
      const peopleFields = fields.filter(
        (field) => field === "passengers" || field === "luggage",
      );
      return (
        <form
          method="dialog"
          noValidate
          autoComplete="off"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            const first = fields.find((field) => errors[field]);
            if (first) {
              setAttempted(true);
              event.currentTarget
                .querySelector<HTMLInputElement>("#trip-" + first)
                ?.focus();
              return;
            }
            setAttempted(false);
            dispatch({ type: "next" });
            void runVehicleSearch();
          }}
        >
          {!hydrated && (
            <p className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated p-4 text-sm text-foreground-muted">
              {labels.noJs}
            </p>
          )}
          <fieldset disabled={!hydrated} className="min-w-0 space-y-5">
            <legend className="sr-only">{labels.trip}</legend>
            <div className="grid gap-4 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:grid-cols-2 sm:p-5">
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium text-foreground-strong">
                  {labels.service}
                </legend>
                <div className="inline-flex w-full rounded-[var(--radius-pill)] border border-border bg-surface p-1">
                  {(["pointToPoint", "hourly"] as const).map((service) => {
                    const active = trip.service === service;
                    return (
                      <Button
                        key={service}
                        type="button"
                        size="sm"
                        shape="pill"
                        variant={active ? "primary" : "ghost"}
                        aria-pressed={active}
                        className={cn(
                          "min-w-0 flex-1",
                          !active &&
                            "text-foreground-muted hover:text-foreground",
                        )}
                        onClick={() =>
                          dispatch({ type: "edit", changes: { service } })
                        }
                      >
                        {labels[service]}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium text-foreground-strong">
                  {labels.timing}
                </legend>
                <div className="inline-flex w-full rounded-[var(--radius-pill)] border border-border bg-surface p-1">
                  {(["scheduled", "onDemand"] as const).map((timing) => {
                    const active = trip.timing === timing;
                    return (
                      <Button
                        key={timing}
                        type="button"
                        size="sm"
                        shape="pill"
                        variant={active ? "primary" : "ghost"}
                        aria-pressed={active}
                        className={cn(
                          "min-w-0 flex-1",
                          !active &&
                            "text-foreground-muted hover:text-foreground",
                        )}
                        onClick={() =>
                          dispatch({ type: "edit", changes: { timing } })
                        }
                      >
                        {labels[timing]}
                      </Button>
                    );
                  })}
                </div>
                {trip.timing === "onDemand" && (
                  <p className="mt-2 text-sm text-foreground-muted">
                    {labels.notice}
                  </p>
                )}
              </fieldset>
            </div>

            <fieldset className="min-w-0 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
              <legend className="mb-3 text-sm font-semibold text-foreground-strong">
                {labels.routeSection}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                {routeFields.map(renderTripField)}
              </div>
            </fieldset>

            {scheduleFields.length > 0 && (
              <fieldset className="min-w-0 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
                <legend className="mb-3 text-sm font-semibold text-foreground-strong">
                  {labels.scheduleSection}
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {scheduleFields.map(renderTripField)}
                </div>
              </fieldset>
            )}

            <fieldset className="min-w-0 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
              <legend className="mb-3 text-sm font-semibold text-foreground-strong">
                {labels.peopleSection}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                {peopleFields.map(renderTripField)}
              </div>
            </fieldset>
          </fieldset>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={!hydrated}
              className="w-full sm:w-auto"
            >
              {labels.next}
            </Button>
          </div>
        </form>
      );
    }
    if (step === "gateway") {
      return (
        <Gateway
          authLabels={authLabels}
          labels={labels}
          onAccess={(nextAccess) =>
            dispatch({ type: "access", access: nextAccess })
          }
          back={() => dispatch({ type: "back" })}
        />
      );
    }
    if (step === "details") {
      return details ? (
        <PassengerDetails
          labels={labels}
          details={details}
          access={access}
          update={(nextDetails) =>
            dispatch({ type: "details", details: nextDetails })
          }
          onSwitchToSignIn={() => dispatch({ type: "openGateway" })}
          back={() => dispatch({ type: "back" })}
          next={() => dispatch({ type: "next" })}
        />
      ) : null;
    }
    if (step === "vehicle") {
      return (
        <VehicleSelectionStep
          onNext={() => dispatch({ type: "next" })}
          labels={labels}
          locale={locale}
          timing={trip.timing}
          loading={searchLoading}
          result={searchResult}
          selection={vehicle}
          onSelect={(payload) =>
            dispatch({ type: "selectVehicle", ...payload })
          }
          onRetry={() => void runVehicleSearch()}
          onBack={() => dispatch({ type: "back" })}
        />
      );
    }
    if (step === "review") {
      return (
        <ReviewStep
          labels={labels}
          locale={locale}
          revalidation={revalidation}
          holdCreating={holdCreating}
          trip={trip}
          packageId={packageId}
          packageLabels={packageLabels}
          quote={quote}
          details={details}
          onRetry={() => dispatch({ type: "revalidateStart" })}
          onAcceptPriceChange={(accepted) =>
            dispatch({ type: "acceptPriceChange", accepted })
          }
          onCreateHold={() => void handleCreateHold()}
          onEditTrip={() => dispatch({ type: "editTrip" })}
          onChangeVehicle={() => dispatch({ type: "changeVehicle" })}
          onEditDetails={() => dispatch({ type: "editDetails" })}
          onBack={() => dispatch({ type: "back" })}
        />
      );
    }
    if (step === "payment" && hold) {
      return (
        <PaymentStep
          key={hold.holdId}
          labels={labels}
          hold={hold}
          payment={payment}
          errorMessage={
            paymentErrorCode &&
            !(hold.status === "expired" && paymentErrorCode === "HOLD_EXPIRED")
              ? mapBookingErrorCode(paymentErrorCode, labels)
              : null
          }
          releaseErrorMessage={releaseError}
          syncingHold={isSyncingHold}
          renewing={renewingHold || releasingBack}
          onPay={(outcome, paymentMethod) =>
            void handlePay(outcome, paymentMethod)
          }
          onCheckStatus={
            payment === "pending" && canCheckPaymentStatus
              ? () => {
                  const attempt = lastPaymentAttemptRef.current;
                  if (!pendingIdempotencyRef.current || !attempt) return;
                  void handlePay(attempt.outcome, attempt.paymentMethod);
                }
              : undefined
          }
          onExpireNow={() => dispatch({ type: "holdExpired" })}
          onRenew={() => void handleRenewHold()}
          onBack={() => void handleBackFromPayment()}
        />
      );
    }
    if (step === "confirmation" && confirmation) {
      return (
        <ConfirmationStep
          labels={labels}
          locale={locale}
          confirmation={confirmation}
          packageLabels={packageLabels}
          onNewBooking={() => dispatch({ type: "newBooking" })}
        />
      );
    }
    return null;
  }

  const currentIndex = steps.indexOf(step);
  const stepProgress = labels.stepOf
    .replace("{current}", String(currentIndex + 1))
    .replace("{total}", String(steps.length));

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-2 lg:hidden" data-booking-stepper-mobile>
          <p
            className="text-sm font-medium text-brand-primary"
            data-booking-step-progress
          >
            {stepProgress} — {labels[step]}
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-[var(--radius-pill)] bg-surface-subtle"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={currentIndex + 1}
            aria-label={stepProgress}
          >
            <div
              className="h-full rounded-[var(--radius-pill)] [background-image:var(--gradient-brand-cta)] transition-[width] duration-[var(--duration-normal)] ease-[var(--ease-standard)]"
              style={{
                width: `${((currentIndex + 1) / steps.length) * 100}%`,
              }}
            />
          </div>
        </div>

        <ol
          className="hidden gap-3 lg:grid lg:grid-cols-7"
          data-booking-stepper-desktop
        >
          {steps.map((item, index) => {
            const state =
              item === step
                ? "active"
                : index < currentIndex
                  ? "completed"
                  : "upcoming";
            return (
              <li
                key={item}
                aria-current={item === step ? "step" : undefined}
                data-step-state={state}
                className={cn(
                  "flex min-h-16 items-start gap-2 rounded-[var(--radius-md)] border px-3 py-3 text-sm transition-colors",
                  state === "active" &&
                    "border-brand-primary bg-brand-primary/10 text-brand-primary shadow-[var(--shadow-gold-glow)]",
                  state === "completed" &&
                    "border-border-gold bg-surface-elevated text-foreground",
                  state === "upcoming" &&
                    "border-border bg-surface/40 text-foreground-muted",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-pill)] border text-xs font-semibold",
                    state === "active" &&
                      "border-brand-primary bg-brand-primary text-brand-ink",
                    state === "completed" &&
                      "border-brand-primary/50 bg-brand-primary/15 text-brand-primary",
                    state === "upcoming" &&
                      "border-border text-foreground-subtle",
                  )}
                >
                  {state === "completed" ? (
                    <Check aria-hidden="true" className="size-3.5" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="min-w-0 font-medium leading-snug">
                  {labels[item]}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {session?.status === "authenticated" &&
        session.memberships.length > 0 &&
        step !== "confirmation" && (
          <div
            data-booking-scope-switcher
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-3 text-sm"
          >
            <div className="space-y-0.5">
              <p className="font-medium text-foreground-strong">
                {labels.bookingScopeLabel}
              </p>
              {session.user && (
                <p className="text-xs text-foreground-muted">
                  {labels.signedInAs.replace("{email}", session.user.email)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                shape="pill"
                variant={!corporate ? "primary" : "outline"}
                aria-pressed={!corporate}
                disabled={paymentLocked || holdCreating}
                onClick={() =>
                  dispatch({ type: "setCorporateContext", corporate: null })
                }
              >
                {labels.personalScope}
              </Button>
              {session.memberships.map((membership) => {
                const isSelected =
                  corporate?.organizationId === membership.organizationId;
                return (
                  <Button
                    key={membership.memberId}
                    type="button"
                    size="sm"
                    shape="pill"
                    variant={isSelected ? "primary" : "outline"}
                    aria-pressed={isSelected}
                    disabled={paymentLocked || holdCreating}
                    onClick={() =>
                      dispatch({
                        type: "setCorporateContext",
                        corporate: {
                          organizationId: membership.organizationId,
                          organizationName: membership.organizationName,
                        },
                      })
                    }
                  >
                    {session.memberships.length > 1
                      ? `${labels.corporateScope}: ${membership.organizationName}`
                      : labels.corporateScope}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

      {corporate && step !== "confirmation" && (
        <div
          data-corporate-context
          className="flex flex-wrap items-start gap-3 rounded-[var(--radius-md)] border border-brand-primary/30 bg-brand-primary/10 p-3 text-sm"
        >
          <Building2
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-brand-primary"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{labels.corporateBadge}</Badge>
              <span className="font-medium text-foreground">
                {labels.corporateTitle}
              </span>
            </div>
            <p className="text-foreground-muted">
              {labels.corporateNotice.replace(
                "{organization}",
                corporate.organizationName,
              )}
            </p>
          </div>
        </div>
      )}

      {packageId && step !== "confirmation" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-3 text-sm shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{labels.packageSelected}</Badge>
            <span className="font-medium text-foreground">
              {packageLabels?.[packageId] ?? packageId}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={holdCreating || renewingHold || paymentLocked}
            onClick={() => dispatch({ type: "clearPackage" })}
          >
            {labels.clearPackage}
          </Button>
        </div>
      )}

      {step === "confirmation" ? (
        <div className="space-y-5">
          <h2
            ref={heading}
            tabIndex={-1}
            className="masar-heading-md scroll-mt-28 text-center text-foreground-strong lg:scroll-mt-36"
          >
            {labels[step]}
          </h2>
          {renderStep()}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,13fr)_minmax(18rem,7fr)] lg:items-start">
          <div className="min-w-0 space-y-5">
            <MobileSummaryBar
              key={step}
              labels={labels}
              locale={locale}
              step={step}
              trip={trip}
              packageId={packageId}
              packageLabels={packageLabels}
              quote={quote}
            />
            <div
              className="rounded-[var(--radius-lg)] border border-border-gold bg-surface p-5 shadow-[var(--shadow-sm)] sm:p-7"
              data-booking-step-card
            >
              <h2
                ref={heading}
                tabIndex={-1}
                className="masar-heading-md mb-5 scroll-mt-28 text-foreground-strong lg:scroll-mt-36"
              >
                {labels[step]}
              </h2>
              {renderStep()}
            </div>
          </div>

          <aside
            className="hidden lg:sticky lg:top-[calc(var(--site-header-height)+1rem)] lg:block"
            aria-label={labels.summary}
            data-booking-summary-desktop
          >
            <div className="rounded-[var(--radius-lg)] border border-border-gold bg-surface-elevated p-5 shadow-[var(--shadow-sm)]">
              <h3 className="masar-heading-sm mb-4 flex items-center gap-2 text-brand-primary">
                <Route aria-hidden="true" className="size-4" />
                <span>{labels.summary}</span>
              </h3>
              <BookingSummary
                labels={labels}
                locale={locale}
                trip={trip}
                packageId={packageId}
                packageLabels={packageLabels}
                quote={quote}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
