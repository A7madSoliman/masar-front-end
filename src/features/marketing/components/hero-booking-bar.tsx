"use client";

import { useId, useState } from "react";
import styles from "./home-hero.module.css";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/lib/i18n/navigation";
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
}

/**
 * Interactive Hero Booking Bar preview with Point-to-Point / Hourly toggle routing to /booking.
 */
export function HeroBookingBar({ labels }: { labels: HeroBookingBarLabels }) {
  const router = useRouter();
  const [mode, setMode] = useState<"pointToPoint" | "hourly">("pointToPoint");
  const noticeId = useId();
  const hourly = mode === "hourly";
  const fields = [
    {
      name: "pickup",
      label: labels.pickupLabel,
      value: labels.pickupPlaceholder,
      iconClass: styles.iconMapPin,
      type: "text",
    },
    hourly
      ? {
          name: "hours",
          label: labels.hoursLabel,
          value: labels.hoursPlaceholder,
          iconClass: styles.iconTime,
          type: "text",
        }
      : {
          name: "destination",
          label: labels.destinationLabel,
          value: labels.destinationPlaceholder,
          iconClass: styles.iconMapPin,
          type: "text",
        },
    {
      name: "date",
      label: labels.dateLabel,
      value: "2026-12-20",
      iconClass: styles.iconCalendar,
      type: "date",
    },
    {
      name: "time",
      label: labels.timeLabel,
      value: "09:00",
      iconClass: styles.iconTime,
      type: "time",
    },
  ];

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      <form
        onSubmit={handleSubmit}
        className={styles.bar}
        aria-describedby={noticeId}
      >
        {fields.map(({ name, label, value, iconClass, type }) => (
          <label
            key={type === "text" && name !== "pickup" ? "secondary" : name}
            className={styles.field}
          >
            <span className={styles.icon}>
              <span
                aria-hidden="true"
                className={cn(styles.iconGlyph, iconClass)}
              />
            </span>
            <span className={styles.control}>
              {label}
              <input
                key={name}
                type={type}
                name={name}
                defaultValue={value}
                placeholder={type === "text" ? value : undefined}
                dir={type === "text" ? undefined : "ltr"}
              />
            </span>
          </label>
        ))}
        <Button type="submit" aria-describedby={noticeId}>
          {labels.submit}
        </Button>
      </form>
      <p className={styles.notice} id={noticeId}>
        {labels.previewNotice}
      </p>
    </div>
  );
}
