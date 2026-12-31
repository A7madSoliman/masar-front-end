"use client";

import { useEffect, useRef } from "react";
import { Route } from "lucide-react";
import type { AuthLabels } from "@/features/auth";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { useBookingJourney } from "../hooks/use-booking-journey";
import { mapBookingErrorCode } from "../model/booking-api-adapter";
import { mapCardLast4FieldError } from "../model/booking-adapter-helpers";
import type {
  CreateBookingHoldService,
  ReleaseBookingHoldService,
  RevalidateBookingService,
  SubmitSimulatedPaymentService,
  SyncBookingHoldService,
} from "../model/checkout";
import type { FleetCapacity } from "../model/cairo-schedule";
import type { PackageId } from "../model/handoff";
import type { VehicleSearchService } from "../model/vehicle-search";
import {
  BookingContextBanners,
  BookingStepper,
} from "./booking-journey-chrome";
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

export function BookingJourney({
  authLabels,
  labels,
  locale = "en",
  packageLabels,
  fleetCapacity,
  searchVehicles,
  services = {},
}: {
  authLabels: AuthLabels;
  labels: Labels;
  locale?: AppLocale;
  packageLabels?: PackageLabels;
  /** `undefined` or `null` skips inline capacity checks; an empty active catalog flags `fleetUnavailable`. */
  fleetCapacity?: FleetCapacity | null;
  searchVehicles?: VehicleSearchService;
  services?: {
    revalidate?: RevalidateBookingService;
    createHold?: CreateBookingHoldService;
    releaseHold?: ReleaseBookingHoldService;
    syncHold?: SyncBookingHoldService;
    pay?: SubmitSimulatedPaymentService;
  };
}) {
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
    searchVehicles,
    services,
  });

  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current !== step) heading.current?.focus();
    previous.current = step;
  }, [step]);

  function renderStep() {
    if (step === "trip") {
      return (
        <TripStepForm
          labels={labels}
          trip={trip}
          fleetCapacity={fleetCapacity}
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

  return (
    <div className="space-y-6">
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
