"use client";

import { useId, useState } from "react";
import { Calendar, Clock, MapPin, Navigation } from "lucide-react";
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
  const pickupId = useId();
  const secondaryId = useId();
  const dateId = useId();
  const timeId = useId();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push("/booking");
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-3">
      <div
        role="group"
        aria-label={labels.modeLabel}
        className="inline-flex rounded-[var(--radius-pill)] border border-border-gold bg-surface/90 p-1 backdrop-blur-md"
      >
        <button
          type="button"
          aria-pressed={mode === "pointToPoint"}
          onClick={() => setMode("pointToPoint")}
          className={cn(
            "min-h-10 cursor-pointer rounded-[var(--radius-pill)] px-5 py-2 text-sm font-semibold transition-colors duration-[var(--duration-fast)]",
            mode === "pointToPoint"
              ? "bg-brand-gradient text-brand-ink shadow-[var(--shadow-sm)]"
              : "text-foreground/85 hover:text-brand-primary",
          )}
        >
          {labels.pointToPoint}
        </button>
        <button
          type="button"
          aria-pressed={mode === "hourly"}
          onClick={() => setMode("hourly")}
          className={cn(
            "min-h-10 cursor-pointer rounded-[var(--radius-pill)] px-5 py-2 text-sm font-semibold transition-colors duration-[var(--duration-fast)]",
            mode === "hourly"
              ? "bg-brand-gradient text-brand-ink shadow-[var(--shadow-sm)]"
              : "text-foreground/85 hover:text-brand-primary",
          )}
        >
          {labels.hourly}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="surface-light grid gap-3 rounded-[var(--radius-lg)] border border-border-gold bg-surface-light/95 p-3 shadow-[var(--shadow-gold-glow)] sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.85fr_0.75fr_auto] lg:items-center lg:rounded-[var(--radius-pill)] lg:ps-6 lg:pe-3"
      >
        <div className="flex items-center gap-3 rounded-[var(--radius-xs)] px-2 py-1.5 text-start lg:border-e lg:border-border lg:pe-3">
          <MapPin
            aria-hidden="true"
            className="size-5 shrink-0 text-[#81603c]"
          />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={pickupId}
              className="block text-xs font-semibold text-[#5b5f62]"
            >
              {labels.pickupLabel}
            </label>
            <input
              id={pickupId}
              name="pickup"
              type="text"
              defaultValue={labels.pickupPlaceholder}
              placeholder={labels.pickupPlaceholder}
              className="w-full bg-transparent text-sm font-medium text-[#191c1d] placeholder:text-[#5b5f62] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-[var(--radius-xs)] px-2 py-1.5 text-start lg:border-e lg:border-border lg:pe-3">
          {mode === "pointToPoint" ? (
            <Navigation
              aria-hidden="true"
              className="size-5 shrink-0 text-[#81603c]"
            />
          ) : (
            <Clock
              aria-hidden="true"
              className="size-5 shrink-0 text-[#81603c]"
            />
          )}
          <div className="min-w-0 flex-1">
            <label
              htmlFor={secondaryId}
              className="block text-xs font-semibold text-[#5b5f62]"
            >
              {mode === "pointToPoint"
                ? labels.destinationLabel
                : labels.hoursLabel}
            </label>
            <input
              id={secondaryId}
              name={mode === "pointToPoint" ? "destination" : "hours"}
              type="text"
              key={mode}
              defaultValue={
                mode === "pointToPoint"
                  ? labels.destinationPlaceholder
                  : labels.hoursPlaceholder
              }
              placeholder={
                mode === "pointToPoint"
                  ? labels.destinationPlaceholder
                  : labels.hoursPlaceholder
              }
              className="w-full bg-transparent text-sm font-medium text-[#191c1d] placeholder:text-[#5b5f62] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-[var(--radius-xs)] px-2 py-1.5 text-start lg:border-e lg:border-border lg:pe-3">
          <Calendar
            aria-hidden="true"
            className="size-5 shrink-0 text-[#81603c]"
          />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={dateId}
              className="block text-xs font-semibold text-[#5b5f62]"
            >
              {labels.dateLabel}
            </label>
            <input
              id={dateId}
              name="date"
              type="date"
              dir="ltr"
              defaultValue="2026-12-20"
              className="w-full bg-transparent text-start rtl:text-right text-sm font-medium text-[#191c1d] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-[var(--radius-xs)] px-2 py-1.5 text-start">
          <Clock
            aria-hidden="true"
            className="size-5 shrink-0 text-[#81603c]"
          />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={timeId}
              className="block text-xs font-semibold text-[#5b5f62]"
            >
              {labels.timeLabel}
            </label>
            <input
              id={timeId}
              name="time"
              type="time"
              dir="ltr"
              defaultValue="09:00"
              className="w-full bg-transparent text-start rtl:text-right text-sm font-medium text-[#191c1d] focus:outline-none"
            />
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full sm:col-span-2 lg:col-span-1 lg:w-auto"
        >
          {labels.submit}
        </Button>
      </form>

      <p className="masar-caption text-center text-foreground/80">
        {labels.previewNotice}
      </p>
    </div>
  );
}
