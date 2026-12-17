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
  type Field,
} from "./journey";
import {
  buildVehicleSearchQuery,
  searchSimulatedVehicles,
  type VehicleSearchResult,
  type VehicleSearchService,
} from "./vehicle-search";
import {
  formatIllustrativeUsd,
  VehicleSelectionStep,
} from "./vehicle-selection-step";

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

export function BookingJourney({
  labels,
  locale = "en",
  packageLabels,
  searchVehicles = searchSimulatedVehicles,
}: {
  labels: Labels;
  locale?: AppLocale;
  packageLabels?: PackageLabels;
  searchVehicles?: VehicleSearchService;
}) {
  const [{ step, draft }, dispatch] = useReducer(
    journeyReducer,
    initialJourney,
  );
  const { trip, packageId, vehicle, quote } = draft;
  const [attempted, setAttempted] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<VehicleSearchResult | null>(
    null,
  );
  const searchRequestId = useRef(0);

  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  // Consume any one-shot in-memory handoff from homepage search bar or package cards.
  useEffect(() => {
    const handoff = consumeBookingHandoff();
    if (!handoff) return;
    dispatch({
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

  return (
    <section className="space-y-6 border-y border-border-gold py-6">
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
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

      {packageId && (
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
            onClick={() => dispatch({ type: "clearPackage" })}
          >
            {labels.clearPackage}
          </Button>
        </div>
      )}

      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
        {labels[step]}
      </h2>
      {step === "trip" ? (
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
      ) : step === "gateway" ? (
        <Gateway
          labels={labels}
          onAccess={(access) => dispatch({ type: "access", access })}
          back={() => dispatch({ type: "back" })}
        />
      ) : step === "details" && draft.details ? (
        <PassengerDetails
          labels={labels}
          details={draft.details}
          update={(details) => dispatch({ type: "details", details })}
          back={() => dispatch({ type: "back" })}
        />
      ) : (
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
      )}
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
          {step === "details" && (
            <div>
              <dt className="text-foreground-muted">{labels.details}</dt>
              <dd>{draft.details?.other ? labels.other : labels.self}</dd>
            </div>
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
    </section>
  );
}
