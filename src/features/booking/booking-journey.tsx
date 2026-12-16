"use client";

import {
  useReducer,
  useState,
  useRef,
  useEffect,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  activeFields,
  initialJourney,
  journeyReducer,
  steps,
  validateTrip,
  type Field,
} from "./journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];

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

export function BookingJourney({ labels }: { labels: Labels }) {
  const [
    {
      step,
      draft: { trip },
    },
    dispatch,
  ] = useReducer(journeyReducer, initialJourney);
  const [attempted, setAttempted] = useState(false);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const fields = activeFields(trip);
  const errors = validateTrip(trip);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current !== step) heading.current?.focus();
    previous.current = step;
  }, [step]);

  return (
    <section className="space-y-6 border-y border-border-gold py-6">
      <ol className="grid grid-cols-2 gap-4 text-sm">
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
      ) : (
        <div className="space-y-4">
          <p>{labels.unavailable}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => dispatch({ type: "back" })}
          >
            {labels.back}
          </Button>
        </div>
      )}
      <div className="rounded-xl border border-border p-4">
        <h3 className="mb-3 font-semibold text-brand-primary">
          {labels.summary}
        </h3>
        <dl aria-live="polite" className="grid gap-3 text-sm sm:grid-cols-2">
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
        </dl>
      </div>
    </section>
  );
}
