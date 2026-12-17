"use client";

import { useId, useState, useSyncExternalStore } from "react";
import styles from "./home-hero.module.css";
import { Button } from "@/components/ui/button";
import { buildSearchHandoff, stageBookingHandoff } from "@/features/booking";
import {
  formatBookingDate,
  formatBookingTime,
} from "@/features/marketing/utils/format-booking-datetime";
import { useRouter } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";

export interface HeroBookingBarLabels {
  modeLabel: string;
  pointToPoint: string;
  hourly: string;
  pickupLabel: string;
  pickupPlaceholder: string;
  destinationLabel: string;
  destinationPlaceholder: string;
  hoursLabel: string;
  hoursPlaceholder: string;
  dateLabel: string;
  timeLabel: string;
  submit: string;
  previewNotice: string;
  requiresJavaScript: string;
}

const subscribe = () => () => {};
const DEFAULT_BOOKING_DATE = "2026-12-20";
const DEFAULT_BOOKING_TIME = "09:00";

function openNativePicker(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Browsers without showPicker or restricted gesture calls fall back to native behavior.
  }
}

/**
 * Interactive Hero Booking Bar preview with Point-to-Point / Hourly toggle routing to /booking.
 */
export function HeroBookingBar({
  labels,
  locale = "en",
}: {
  labels: HeroBookingBarLabels;
  locale?: AppLocale;
}) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [mode, setMode] = useState<"pointToPoint" | "hourly">("pointToPoint");
  const [pickupValue, setPickupValue] = useState("");
  const [destinationValue, setDestinationValue] = useState("");
  const [hoursValue, setHoursValue] = useState("");
  const [dateValue, setDateValue] = useState(DEFAULT_BOOKING_DATE);
  const [timeValue, setTimeValue] = useState(DEFAULT_BOOKING_TIME);
  const baseId = useId();
  const noticeId = `${baseId}-notice`;
  const hourly = mode === "hourly";

  const formattedDate = formatBookingDate(dateValue, locale);
  const formattedTime = formatBookingTime(timeValue, locale);

  const fields = [
    {
      name: "pickup",
      label: labels.pickupLabel,
      value: pickupValue,
      placeholder: labels.pickupPlaceholder,
      onChange: setPickupValue,
      iconClass: styles.iconMapPin,
      type: "text" as const,
    },
    hourly
      ? {
          name: "hours",
          label: labels.hoursLabel,
          value: hoursValue,
          placeholder: labels.hoursPlaceholder,
          onChange: setHoursValue,
          iconClass: styles.iconTime,
          type: "text" as const,
        }
      : {
          name: "destination",
          label: labels.destinationLabel,
          value: destinationValue,
          placeholder: labels.destinationPlaceholder,
          onChange: setDestinationValue,
          iconClass: styles.iconMapPin,
          type: "text" as const,
        },
    {
      name: "date",
      label: labels.dateLabel,
      value: dateValue,
      formattedValue: formattedDate,
      onChange: setDateValue,
      iconClass: styles.iconCalendar,
      type: "date" as const,
    },
    {
      name: "time",
      label: labels.timeLabel,
      value: timeValue,
      formattedValue: formattedTime,
      onChange: setTimeValue,
      iconClass: styles.iconTime,
      type: "time" as const,
    },
  ];

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    stageBookingHandoff(
      buildSearchHandoff({
        service: mode,
        pickup: pickupValue,
        destination: destinationValue,
        hours: hoursValue,
        date: dateValue,
        time: timeValue,
      }),
    );
    router.push("/booking");
  }

  return (
    <div className={styles.booking}>
      <div role="group" aria-label={labels.modeLabel} className={styles.modes}>
        {(["pointToPoint", "hourly"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => setMode(option)}
          >
            {labels[option]}
          </button>
        ))}
      </div>
      {/* Never fall back to a GET containing trip details. */}
      <form
        method="dialog"
        noValidate
        onSubmit={handleSubmit}
        className={styles.bar}
        aria-describedby={noticeId}
      >
        {fields.map((field) => {
          const fieldKey =
            field.type === "text" && field.name !== "pickup"
              ? "secondary"
              : field.name;
          const fieldId = `${baseId}-${fieldKey}`;

          if (field.type === "text") {
            return (
              <label key={fieldKey} className={styles.field}>
                <span className={styles.icon}>
                  <span
                    aria-hidden="true"
                    className={cn(styles.iconGlyph, field.iconClass)}
                  />
                </span>
                <span className={styles.control}>
                  {field.label}
                  <input
                    key={field.name}
                    type="text"
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value)}
                    placeholder={field.placeholder}
                  />
                </span>
              </label>
            );
          }

          return (
            <div key={fieldKey} className={styles.field}>
              <span className={styles.icon}>
                <span
                  aria-hidden="true"
                  className={cn(styles.iconGlyph, field.iconClass)}
                />
              </span>
              <span className={styles.control}>
                <label htmlFor={fieldId} className={styles.fieldLabel}>
                  {field.label}
                </label>
                <span aria-hidden="true" className={styles.formattedValue}>
                  {field.formattedValue}
                </span>
              </span>
              <input
                id={fieldId}
                type={field.type}
                value={field.value}
                onChange={(event) => field.onChange(event.target.value)}
                onClick={(event) => openNativePicker(event.currentTarget)}
                className={styles.nativePicker}
              />
            </div>
          );
        })}
        <Button type="submit" disabled={!hydrated} aria-describedby={noticeId}>
          {labels.submit}
        </Button>
      </form>
      <p className={styles.notice} id={noticeId}>
        {labels.previewNotice}
      </p>
      {!hydrated && (
        <p className={styles.notice}>{labels.requiresJavaScript}</p>
      )}
    </div>
  );
}
