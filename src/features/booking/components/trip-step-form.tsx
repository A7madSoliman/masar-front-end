"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  CalendarDays,
  Clock,
  Flag,
  Luggage,
  MapPin,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { fieldControlVariants } from "@/components/ui/field-control";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/lib/format-booking-datetime";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import {
  activeFields,
  validateTrip,
  type Action,
  type Field,
  type Trip,
} from "../model/journey";
import {
  getCairoTodayDate,
  type FleetCapacity,
  type TripIssue,
} from "../model/cairo-schedule";

type Labels = AppMessages["deferred"]["booking"]["journey"];

function formatTripIssue(
  field: Field,
  issue: TripIssue,
  labels: Labels,
  fleetCapacity?: FleetCapacity | null,
): string {
  switch (issue) {
    case "maxPassengersExceeded":
      return labels.maxPassengersExceeded.replace(
        "{max}",
        String(fleetCapacity?.maxPassengers ?? 0),
      );
    case "maxLuggageExceeded":
      return labels.maxLuggageExceeded.replace(
        "{max}",
        String(fleetCapacity?.maxLuggage ?? 0),
      );
    default:
      return labels[issue];
  }
}

const subscribe = () => () => {};

function openNativePicker(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Browsers without showPicker or restricted gesture calls fall back to native behavior.
  }
}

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

export function TripStepForm({
  labels,
  locale = "en",
  trip,
  fleetCapacity,
  capacityLoading = false,
  capacityFailed = false,
  onRetryCapacity,
  serverErrors,
  dispatch,
  runVehicleSearch,
}: {
  labels: Labels;
  locale?: AppLocale;
  trip: Trip;
  fleetCapacity?: FleetCapacity | null;
  capacityLoading?: boolean;
  capacityFailed?: boolean;
  onRetryCapacity?: () => void;
  serverErrors?: Partial<Record<Field, TripIssue>>;
  dispatch: (action: Action) => void;
  runVehicleSearch: () => Promise<void>;
}) {
  const [attempted, setAttempted] = useState(false);
  const [effectiveMinDate, setEffectiveMinDate] = useState<string | undefined>(
    undefined,
  );
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const fields = activeFields(trip);
  const errors = {
    ...validateTrip(trip, undefined, fleetCapacity),
    ...serverErrors,
  };

  useEffect(() => {
    const freshToday = getCairoTodayDate();
    if (freshToday) {
      // Refresh client-side Cairo today date so Step 1 never uses a stale build/ISR date.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEffectiveMinDate(freshToday);
    }
  }, []);

  useEffect(() => {
    if (!capacityLoading && capacityFailed) {
      document.getElementById("trip-passengers")?.focus();
    }
  }, [capacityFailed, capacityLoading]);

  function renderTripField(field: Field) {
    const id = "trip-" + field;
    const suppressedByCapacityLoading =
      capacityLoading &&
      field === "passengers" &&
      errors[field] === "fleetUnavailable";
    const issue =
      !suppressedByCapacityLoading &&
      (attempted || capacityFailed || Boolean(serverErrors?.[field])) &&
      errors[field];
    const error = issue
      ? formatTripIssue(field, issue, labels, fleetCapacity)
      : undefined;
    const Icon = fieldIcons[field];
    if (field === "date" || field === "time") {
      const hasValue = Boolean(trip[field].trim());
      const displayValue = hasValue
        ? field === "date"
          ? formatBookingDate(trip.date, locale)
          : formatBookingTime(trip.time, locale)
        : "—";
      return (
        <FormField
          key={field}
          id={id}
          label={labels[field]}
          error={error}
          required
          className="min-w-0"
        >
          <div
            className={cn(
              fieldControlVariants({ surface: "dark", error: !!error }),
              "relative flex min-h-12 items-center px-4 py-3 ps-11",
              "has-[:focus-visible]:border-brand-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-primary/40",
              !hydrated && "cursor-not-allowed opacity-55",
            )}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 inline-flex items-center text-foreground-muted"
            >
              <Icon className="size-4" />
            </span>
            <span
              aria-hidden="true"
              data-trip-field-display={field}
              className={cn(
                "block min-w-0 flex-1 truncate text-start",
                hasValue ? "text-[#fdfdfd]" : "text-[#9ea3a1]",
              )}
            >
              {displayValue}
            </span>
            <input
              {...controls[field]}
              {...(field === "date" && effectiveMinDate
                ? { min: effectiveMinDate }
                : {})}
              {...getFieldA11yProps(id, { error })}
              required
              aria-invalid={error ? true : undefined}
              value={trip[field]}
              onChange={(event) =>
                dispatch({
                  type: "edit",
                  changes: { [field]: event.target.value },
                })
              }
              onClick={(event) => openNativePicker(event.currentTarget)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:p-0 [&::-webkit-calendar-picker-indicator]:opacity-0"
            />
          </div>
        </FormField>
      );
    }
    const max =
      field === "passengers" && fleetCapacity && fleetCapacity.maxPassengers > 0
        ? fleetCapacity.maxPassengers
        : field === "luggage" && fleetCapacity && fleetCapacity.maxLuggage >= 0
          ? fleetCapacity.maxLuggage
          : undefined;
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
          {...(max !== undefined ? { max } : {})}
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
        if (capacityLoading) return;
        const freshToday = getCairoTodayDate();
        if (freshToday && freshToday !== effectiveMinDate) {
          setEffectiveMinDate(freshToday);
        }
        const first = fields.find((field) => errors[field]);
        if (first) {
          setAttempted(true);
          event.currentTarget
            .querySelector<HTMLInputElement>("#trip-" + first)
            ?.focus();
          return;
        }
        setAttempted(false);
        dispatch({ type: "next", fleetCapacity });
        void runVehicleSearch();
      }}
    >
      {!hydrated && (
        <>
          <noscript>
            <style>{`[data-booking-no-js]{display:block!important}`}</style>
          </noscript>
          <p
            data-booking-no-js=""
            className="hidden rounded-[var(--radius-sm)] border border-border bg-surface-elevated p-4 text-sm text-foreground-muted"
          >
            {labels.noJs}
          </p>
        </>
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
                      !active && "text-foreground-muted hover:text-foreground",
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
                      !active && "text-foreground-muted hover:text-foreground",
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
          {capacityFailed && onRetryCapacity ? (
            <div className="mt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryCapacity}
              >
                {labels.retry}
              </Button>
            </div>
          ) : null}
        </fieldset>
      </fieldset>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
        {capacityLoading ? (
          <p role="status" className="text-sm text-foreground-muted">
            {labels.loadingCapacity}
          </p>
        ) : null}
        <Button
          type="submit"
          disabled={!hydrated || capacityLoading}
          className="w-full sm:w-auto"
        >
          {labels.next}
        </Button>
      </div>
    </form>
  );
}
