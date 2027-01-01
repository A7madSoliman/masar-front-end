"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Route } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { AuthLabels } from "@/features/auth";
import {
  getBookingFleetCapacity,
  isValidBookingFleetCapacity,
  type BookingFleetCapacityApiDto,
} from "@/lib/api/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  useBookingJourney,
  type BookingRestoreNotice,
} from "../hooks/use-booking-journey";
import { mapBookingErrorCode } from "../model/booking-api-adapter";
import { mapCardLast4FieldError } from "../model/booking-adapter-helpers";
import type {
  CreateBookingHoldService,
  ReleaseBookingHoldService,
  RestoreBookingHoldService,
  RevalidateBookingService,
  SubmitSimulatedPaymentService,
  SyncBookingHoldService,
} from "../model/checkout";
import type { FleetCapacity } from "../model/cairo-schedule";
import { clearBookingDraftDataset } from "../model/draft-storage";
import type { PackageId } from "../model/handoff";
import type { VehicleSearchService } from "../model/vehicle-search";
import {
  BookingContextBanners,
  BookingStepper,
} from "./booking-journey-chrome";
import {
  BookingPreloadSkeletons,
  BookingRestoreSkeleton,
} from "./booking-restore-skeleton";
import { BookingSummary, MobileSummaryBar } from "./booking-summary";
import { ConfirmationStep } from "./confirmation-step";
import { Gateway } from "./gateway";
import { PassengerDetails } from "./passenger-details";
import { PaymentStep } from "./payment-step";
import { ReviewStep } from "./review-step";
import { TripStepForm } from "./trip-step-form";
import { VehicleSelectionStep } from "./vehicle-selection-step";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Partial<Record<PackageId, string>>;

const subscribeHydrated = () => () => {};

function mapRestoreNoticeMessage(
  notice: BookingRestoreNotice,
  labels: Labels,
): string {
  switch (notice.kind) {
    case "detailsPrivacy":
      return labels.restoreDetailsPrivacyNotice;
    case "passengerPrivacy":
      return labels.restorePassengerPrivacyNotice;
    case "guestPaymentPrivacy":
      return labels.restoreGuestPaymentPrivacyNotice;
    case "holdExpired":
      return labels.errors.holdExpired;
    case "holdReleased":
      return labels.errors.holdReleased;
    case "holdNotFound":
      return labels.errors.holdNotFound;
    case "holdAlreadyConsumed":
      return labels.errors.holdAlreadyConsumed;
    case "holdRestoreError":
      return labels.errors.networkError;
  }
}

function adaptFleetCapacity(dto: BookingFleetCapacityApiDto): FleetCapacity {
  return {
    maxPassengers: dto.maxPassengers,
    maxLuggage: dto.maxLuggage,
    classes: dto.classes.map((item) => ({
      slug: item.slug,
      maxPassengers: item.maxPassengers,
      maxLuggage: item.maxLuggage,
    })),
  };
}

async function loadFleetCapacityClient(
  signal?: AbortSignal,
): Promise<FleetCapacity | null> {
  try {
    const response = await getBookingFleetCapacity(signal);
    return isValidBookingFleetCapacity(response)
      ? adaptFleetCapacity(response)
      : null;
  } catch {
    return null;
  }
}

export function BookingJourney({
  authLabels,
  labels,
  locale = "en",
  packageLabels,
  fleetCapacity,
  searchVehicles,
  loadFleetCapacity = loadFleetCapacityClient,
  services = {},
}: {
  authLabels: AuthLabels;
  labels: Labels;
  locale?: AppLocale;
  packageLabels?: PackageLabels;
  /**
   * Active fleet capacity envelope. `null` retries client-side with a
   * fail-closed loading/error UI; `undefined` also fails closed on submit; an
   * empty active catalog flags `fleetUnavailable`.
   */
  fleetCapacity?: FleetCapacity | null;
  /** Optional client-side retry loader used when SSR fleet capacity is `null`. */
  loadFleetCapacity?: (signal?: AbortSignal) => Promise<FleetCapacity | null>;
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
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );
  const [fallbackCapacity, setFallbackCapacity] = useState<
    { status: "ready"; capacity: FleetCapacity } | { status: "error" } | null
  >(null);
  const [capacityAttempt, setCapacityAttempt] = useState(0);
  const capacityLoading = fleetCapacity === null && fallbackCapacity === null;
  const capacityFailed =
    fleetCapacity === null && fallbackCapacity?.status === "error";
  const resolvedFleetCapacity =
    fleetCapacity === null
      ? fallbackCapacity?.status === "ready"
        ? fallbackCapacity.capacity
        : null
      : fleetCapacity;

  const {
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
  } = useBookingJourney({
    labels,
    locale,
    packageLabels,
    fleetCapacity: resolvedFleetCapacity,
    capacityLoading,
    searchVehicles,
    services,
  });

  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);

  useLayoutEffect(() => {
    if (hydrated && !isRestoringDraft) {
      clearBookingDraftDataset();
    }
  }, [hydrated, isRestoringDraft]);

  useEffect(() => {
    if (isRestoringDraft) return;
    if (previous.current !== step) heading.current?.focus();
    previous.current = step;
  }, [isRestoringDraft, step]);

  // SSR fleet-capacity can time out on a cold backend; retry from the browser
  // while keeping Step-1 fail-closed (loading / inline error + Retry) until
  // the active envelope resolves.
  useEffect(() => {
    if (fleetCapacity !== null) return;
    const controller = new AbortController();
    let active = true;
    void loadFleetCapacity(controller.signal)
      .then((capacity) => {
        if (!active) return;
        if (capacity && isValidBookingFleetCapacity(capacity)) {
          setFallbackCapacity({ status: "ready", capacity });
        } else {
          setFallbackCapacity({ status: "error" });
        }
      })
      .catch(() => {
        if (active) {
          setFallbackCapacity({ status: "error" });
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [capacityAttempt, fleetCapacity, loadFleetCapacity]);

  function retryFleetCapacity() {
    setFallbackCapacity(null);
    setCapacityAttempt((attempt) => attempt + 1);
  }

  function renderStep() {
    if (step === "trip") {
      return (
        <TripStepForm
          labels={labels}
          locale={locale}
          trip={trip}
          fleetCapacity={resolvedFleetCapacity}
          capacityLoading={capacityLoading}
          capacityFailed={capacityFailed}
          onRetryCapacity={
            fleetCapacity === null ? retryFleetCapacity : undefined
          }
          serverErrors={serverTripErrors}
          dispatch={dispatch}
          runVehicleSearch={runVehicleSearch}
        />
      );
    }
    if (step === "gateway") {
      return (
        <Gateway
          authLabels={authLabels}
          labels={labels}
          locale={locale}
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
      const passengers = Math.max(
        1,
        Number.parseInt(trip.passengers.trim(), 10) || 1,
      );
      const luggage = Math.max(
        0,
        Number.parseInt(trip.luggage.trim(), 10) || 0,
      );
      return (
        <VehicleSelectionStep
          onNext={() => dispatch({ type: "next" })}
          labels={labels}
          locale={locale}
          timing={trip.timing}
          passengers={passengers}
          luggage={luggage}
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
          serverCardLast4Error={mapCardLast4FieldError(
            paymentFieldErrors,
            labels,
          )}
          releaseErrorMessage={releaseError}
          syncingHold={isSyncingHold}
          renewing={renewingHold || releasingBack}
          onPay={(outcome, paymentMethod) =>
            void handlePay(outcome, paymentMethod)
          }
          onCheckStatus={
            payment === "pending" && canCheckPaymentStatus
              ? handleCheckPaymentStatus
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

  // Post-hydration active restore: render ONLY the single matched step skeleton
  // until session, fleet capacity, search/quote, or hold restoration settles.
  if (hydrated && isRestoringDraft && restoringStep) {
    return (
      <div data-booking-restore-skeleton="active" aria-busy="true">
        <span className="sr-only">{labels.restoringDraft}</span>
        <BookingRestoreSkeleton step={restoringStep} labels={labels} />
      </div>
    );
  }

  const liveShell = (
    <div className="space-y-6" data-booking-live-shell="">
      <BookingStepper step={step} labels={labels} />
      <BookingContextBanners
        session={session}
        labels={labels}
        corporate={corporate}
        packageId={packageId}
        packageLabels={packageLabels}
        step={step}
        paymentLocked={paymentLocked}
        holdCreating={holdCreating}
        renewingHold={renewingHold}
        dispatch={dispatch}
      />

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
              {restoreNotice ? (
                <Alert
                  variant={restoreNotice.variant}
                  data-booking-restore-notice={restoreNotice.kind}
                  className="mb-5"
                >
                  <AlertDescription>
                    {mapRestoreNoticeMessage(restoreNotice, labels)}
                  </AlertDescription>
                </Alert>
              ) : null}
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

  // Pre-hydration: render CSS-gated live shell alongside step-matched preload
  // skeletons so fresh visitors / <noscript> paint Step 1 immediately while
  // reloads with a valid draft paint ONLY the matched step skeleton before
  // first paint with zero hydration warnings.
  if (!hydrated) {
    return (
      <>
        {liveShell}
        <BookingPreloadSkeletons labels={labels} />
      </>
    );
  }

  return liveShell;
}
