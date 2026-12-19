"use client";

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Gateway } from "./gateway";
import { PassengerDetails } from "./passenger-details";
import { ReviewStep } from "./review-step";
import { PaymentStep } from "./payment-step";
import { ConfirmationStep } from "./confirmation-step";
import { formatIllustrativeUsd } from "./format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { consumeBookingHandoff, type PackageId } from "./handoff";
import {
  activeFields,
  initialJourney,
  journeyReducer,
  steps,
  validateTrip,
  type Action,
  type Field,
} from "./journey";
import {
  BookingHoldRejectedError,
  createBookingHold,
  revalidateBookingQuote,
  releaseSimulatedHold,
  submitSimulatedPayment,
  type CreateBookingHoldService,
  type RevalidateBookingService,
  type SimulatedPaymentOutcome,
  type SubmitSimulatedPaymentService,
} from "./checkout";
import {
  buildVehicleSearchQuery,
  searchSimulatedVehicles,
  type VehicleSearchResult,
  type VehicleSearchService,
} from "./vehicle-search";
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
  labels,
  locale = "en",
  packageLabels,
  searchVehicles = searchSimulatedVehicles,
  services = {},
}: {
  labels: Labels;
  locale?: AppLocale;
  packageLabels?: PackageLabels;
  searchVehicles?: VehicleSearchService;
  services?: {
    revalidate?: RevalidateBookingService;
    createHold?: CreateBookingHoldService;
    pay?: SubmitSimulatedPaymentService;
  };
}) {
  const [
    { step, draft, revalidation, hold, payment, confirmation },
    dispatchState,
  ] = useReducer(journeyReducer, initialJourney);
  const { trip, packageId, vehicle, quote, details, access } = draft;
  const revalidateService = services.revalidate ?? revalidateBookingQuote;
  const createHoldService = services.createHold ?? createBookingHold;
  const payService = services.pay ?? submitSimulatedPayment;
  const [attempted, setAttempted] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<VehicleSearchResult | null>(
    null,
  );
  const [holdCreating, setHoldCreating] = useState(false);
  const [renewingHold, setRenewingHold] = useState(false);
  const searchRequestId = useRef(0);
  const revalidationRequestId = useRef(0);
  const paymentInFlight = useRef(false);
  const activeHoldIdRef = useRef<string | null>(null);

  const releaseActiveHold = useCallback(() => {
    const holdId = activeHoldIdRef.current;
    if (!holdId) return;
    releaseSimulatedHold(holdId);
    activeHoldIdRef.current = null;
  }, []);

  const dispatch = useCallback(
    (action: Action) => {
      if (
        action.type === "clearPackage" &&
        (holdCreating || renewingHold || payment === "processing")
      ) {
        return;
      }
      if (activeHoldIdRef.current) {
        const shouldRelease =
          action.type === "edit" ||
          action.type === "selectVehicle" ||
          action.type === "details" ||
          action.type === "clearPackage" ||
          action.type === "changeVehicle" ||
          action.type === "newBooking" ||
          action.type === "hydrate" ||
          (action.type === "back" &&
            payment !== "processing" &&
            !paymentInFlight.current);
        if (shouldRelease) releaseActiveHold();
      }
      dispatchState(action);
    },
    [holdCreating, payment, releaseActiveHold, renewingHold],
  );

  useEffect(() => {
    activeHoldIdRef.current = hold?.status === "active" ? hold.holdId : null;
  }, [hold]);

  useEffect(
    () => () => {
      const holdId = activeHoldIdRef.current;
      if (holdId) releaseSimulatedHold(holdId);
    },
    [],
  );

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
      const result = await searchVehicles(query);
      if (searchRequestId.current === requestId) {
        setSearchResult(result);
        setSearchLoading(false);
      }
    } catch {
      if (searchRequestId.current === requestId) {
        setSearchResult({ status: "error", code: "SERVICE_UNAVAILABLE" });
        setSearchLoading(false);
      }
    }
  }, [packageId, searchVehicles, trip]);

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
          result: { status: "error" },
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
      });
      action = { type: "holdCreated", hold: newHold };
    } catch (error) {
      action = {
        type: "revalidateResult",
        result:
          error instanceof BookingHoldRejectedError
            ? error.result
            : { status: "error" },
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
      });
      action = { type: "holdCreated", hold: newHold };
    } catch (error) {
      action = {
        type: "renewalRejected",
        result:
          error instanceof BookingHoldRejectedError
            ? error.result
            : { status: "error" },
      };
    }
    setRenewingHold(false);
    dispatch(action);
  }

  async function handlePay(outcome: SimulatedPaymentOutcome) {
    if (paymentInFlight.current || payment === "processing") return;
    if (!hold || hold.status !== "active") return;
    paymentInFlight.current = true;
    dispatch({ type: "paymentStart" });
    const idempotencyKey = nextIdempotencyKey();
    let action: Action;
    try {
      const result = await payService({
        holdId: hold.holdId,
        idempotencyKey,
        outcome,
      });
      paymentInFlight.current = false;
      if (result.status === "paid") {
        action = { type: "paymentConfirmed", confirmation: result.booking };
      } else if (result.status === "failed") {
        action = { type: "paymentFailed" };
      } else if (result.status === "cancelled") {
        action = { type: "paymentCancelled" };
      } else {
        action = { type: "paymentExpired" };
      }
    } catch {
      paymentInFlight.current = false;
      action = { type: "paymentFailed" };
    }
    dispatch(action);
  }

  const fields = activeFields(trip);
  const errors = validateTrip(trip);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current !== step) heading.current?.focus();
    previous.current = step;
  }, [step]);

  const selectedVehicleLabel = quote
    ? quote.modelName
      ? `${labels.classes[quote.classId]} — ${quote.modelName}`
      : labels.classes[quote.classId]
    : undefined;

  function renderStep() {
    if (step === "trip") {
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
          {!hydrated && <p>{labels.noJs}</p>}
          <fieldset
            disabled={!hydrated}
            className="grid min-w-0 gap-5 sm:grid-cols-2"
          >
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm">{labels.service}</legend>
              <div className="flex flex-wrap gap-2">
                {(["pointToPoint", "hourly"] as const).map((service) => (
                  <Button
                    key={service}
                    type="button"
                    variant={trip.service === service ? "primary" : "outline"}
                    aria-pressed={trip.service === service}
                    onClick={() =>
                      dispatch({ type: "edit", changes: { service } })
                    }
                  >
                    {labels[service]}
                  </Button>
                ))}
              </div>
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm">{labels.timing}</legend>
              <div className="flex flex-wrap gap-2">
                {(["scheduled", "onDemand"] as const).map((timing) => (
                  <Button
                    key={timing}
                    type="button"
                    variant={trip.timing === timing ? "primary" : "outline"}
                    aria-pressed={trip.timing === timing}
                    onClick={() =>
                      dispatch({ type: "edit", changes: { timing } })
                    }
                  >
                    {labels[timing]}
                  </Button>
                ))}
              </div>
              {trip.timing === "onDemand" && (
                <p className="mt-2 text-sm text-foreground-muted">
                  {labels.notice}
                </p>
              )}
            </fieldset>
            {fields.map((field) => {
              const id = "trip-" + field;
              const issue = attempted && errors[field];
              const error = issue ? labels[issue] : undefined;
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
            })}
          </fieldset>
          <Button type="submit" disabled={!hydrated}>
            {labels.next}
          </Button>
        </form>
      );
    }
    if (step === "gateway") {
      return (
        <Gateway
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
          update={(nextDetails) =>
            dispatch({ type: "details", details: nextDetails })
          }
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
          onRetry={() => dispatch({ type: "revalidateStart" })}
          onAcceptPriceChange={(accepted) =>
            dispatch({ type: "acceptPriceChange", accepted })
          }
          onCreateHold={() => void handleCreateHold()}
          onChangeVehicle={() => dispatch({ type: "changeVehicle" })}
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
          renewing={renewingHold}
          onPay={(outcome) => void handlePay(outcome)}
          onExpireNow={() => dispatch({ type: "holdExpired" })}
          onRenew={() => void handleRenewHold()}
          onBack={() => dispatch({ type: "back" })}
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
    <section className="space-y-6 border-y border-border-gold py-6">
      <ol className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4 lg:grid-cols-7">
        {steps.map((item, index) => (
          <li
            key={item}
            aria-current={item === step ? "step" : undefined}
            className="border-t-2 border-border pt-2 text-foreground-muted aria-[current=step]:border-brand-primary aria-[current=step]:text-brand-primary"
          >
            {index + 1}. {labels[item]}
          </li>
        ))}
      </ol>

      {packageId && step !== "confirmation" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-gold p-3 text-sm">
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
            disabled={holdCreating || renewingHold || payment === "processing"}
            onClick={() => dispatch({ type: "clearPackage" })}
          >
            {labels.clearPackage}
          </Button>
        </div>
      )}

      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
        {labels[step]}
      </h2>
      {renderStep()}
      {step !== "confirmation" && (
        <div className="rounded-xl border border-border p-4">
          <h3 className="mb-3 font-semibold text-brand-primary">
            {labels.summary}
          </h3>
          <dl aria-live="polite" className="grid gap-3 text-sm sm:grid-cols-2">
            {packageId && (
              <div className="min-w-0">
                <dt className="text-foreground-muted">
                  {labels.packageSelected}
                </dt>
                <dd className="wrap-anywhere">
                  <bdi>{packageLabels?.[packageId] ?? packageId}</bdi>
                </dd>
              </div>
            )}
            {(["service", "timing", ...fields] as const).map((field) => (
              <div key={field} className="min-w-0">
                <dt className="text-foreground-muted">{labels[field]}</dt>
                <dd className="wrap-anywhere">
                  <bdi>
                    {field === "service" || field === "timing"
                      ? labels[trip[field]]
                      : trip[field].trim() || "—"}
                  </bdi>
                </dd>
              </div>
            ))}
            {step === "details" && details && (
              <div>
                <dt className="text-foreground-muted">{labels.details}</dt>
                <dd>{details.other ? labels.other : labels.self}</dd>
              </div>
            )}
            {(step === "review" || step === "payment") && details && (
              <>
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{labels.name}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{details.name}</bdi>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{labels.phone}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{details.phone}</bdi>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{labels.email}</dt>
                  <dd className="wrap-anywhere">
                    <bdi>{details.email}</bdi>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-foreground-muted">{labels.details}</dt>
                  <dd>{details.other ? labels.other : labels.self}</dd>
                </div>
                {details.other && (
                  <>
                    <div className="min-w-0">
                      <dt className="text-foreground-muted">
                        {labels.passengerName}
                      </dt>
                      <dd className="wrap-anywhere">
                        <bdi>{details.passengerName}</bdi>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-foreground-muted">
                        {labels.passengerPhone}
                      </dt>
                      <dd className="wrap-anywhere">
                        <bdi>{details.passengerPhone}</bdi>
                      </dd>
                    </div>
                  </>
                )}
                {details.airport && (
                  <div className="min-w-0">
                    <dt className="text-foreground-muted">{labels.airport}</dt>
                    <dd className="wrap-anywhere">
                      <bdi>{details.flight.trim() || "—"}</bdi>
                    </dd>
                  </div>
                )}
              </>
            )}
            {selectedVehicleLabel && (
              <div className="min-w-0">
                <dt className="text-foreground-muted">
                  {labels.selectedVehicle}
                </dt>
                <dd className="wrap-anywhere">
                  <bdi>{selectedVehicleLabel}</bdi>
                </dd>
              </div>
            )}
            {quote && (
              <div className="min-w-0">
                <dt className="text-foreground-muted">{labels.quotedAmount}</dt>
                <dd className="font-semibold text-brand-primary wrap-anywhere">
                  <bdi>{formatIllustrativeUsd(quote.amount, locale)}</bdi>{" "}
                  <span className="text-xs font-normal text-foreground-muted">
                    (
                    {quote.pricingKind === "fixedPackage"
                      ? labels.fixedPackageFare
                      : labels.customFare}
                    )
                  </span>
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </section>
  );
}
