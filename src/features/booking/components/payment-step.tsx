import { useEffect, useState } from "react";
import { AlertTriangle, Timer } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import {
  SIMULATED_LOW_TIME_WARNING_MS,
  type SimulatedPaymentOutcome,
} from "../model/checkout";
import type { JourneyHold, PaymentStatus } from "../model/journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];

function formatRemaining(remainingMs: number) {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}`;
}

export function PaymentStep({
  labels: l,
  hold,
  payment,
  renewing,
  onPay,
  onExpireNow,
  onRenew,
  onBack,
}: {
  labels: Labels;
  hold: JourneyHold;
  payment: PaymentStatus;
  renewing: boolean;
  onPay: (outcome: SimulatedPaymentOutcome) => void;
  onExpireNow: () => void;
  onRenew: () => void;
  onBack: () => void;
}) {
  const [outcome, setOutcome] = useState<SimulatedPaymentOutcome>("success");
  const [now, setNow] = useState(() => Date.now());
  const processing = payment === "processing";
  const expired = hold.status === "expired";
  const busy = processing || renewing;
  const active = hold.status === "active";
  const remainingMs = active ? Math.max(0, hold.expiresAt - now) : 0;
  const lowTime =
    active &&
    remainingMs > 0 &&
    remainingMs <= SIMULATED_LOW_TIME_WARNING_MS &&
    !processing;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hold.holdId, hold.expiresAt]);

  useEffect(() => {
    if (active && !processing && remainingMs <= 0) {
      onExpireNow();
    }
  }, [active, processing, remainingMs, onExpireNow]);

  const controlsDisabled = busy || !active;
  const payDisabled = busy || !active;
  const outcomeOptions: {
    value: SimulatedPaymentOutcome;
    label: string;
  }[] = [
    { value: "success", label: l.paymentSuccessOption },
    { value: "failure", label: l.paymentFailureOption },
    { value: "cancellation", label: l.paymentCancellationOption },
  ];
  const warmHeader = lowTime || expired;

  return (
    <div className="space-y-5">
      <div
        data-payment-hold-header
        data-low-time={lowTime ? "true" : undefined}
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border p-4 transition-colors duration-[var(--duration-normal)] ease-[var(--ease-standard)] sm:p-5",
          warmHeader
            ? "border-warning-dark-border bg-warning-dark-bg"
            : "border-border-gold bg-surface-elevated shadow-[var(--shadow-sm)]",
        )}
      >
        {active ? (
          <>
            <Badge
              variant={lowTime ? "warning" : "success"}
              icon={<Timer aria-hidden="true" className="size-3.5" />}
            >
              {l.holdActiveLabel}
            </Badge>
            <p
              className={cn(
                "text-sm",
                lowTime ? "text-warning-dark-fg" : "text-foreground-muted",
              )}
            >
              {l.holdExpiresIn}{" "}
              <span
                role="timer"
                dir="ltr"
                className={cn(
                  "font-mono text-lg font-semibold tabular-nums",
                  lowTime ? "text-warning-dark-fg" : "text-foreground-strong",
                )}
              >
                {formatRemaining(remainingMs)}
              </span>
            </p>
          </>
        ) : (
          <Badge
            variant="warning"
            icon={<AlertTriangle aria-hidden="true" className="size-3.5" />}
          >
            {l.holdExpiredTitle}
          </Badge>
        )}
      </div>

      <div
        className="space-y-4 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 sm:p-5"
        data-payment-primary
      >
        <Alert variant="info">
          <AlertDescription>{l.simulationCheckoutNotice}</AlertDescription>
        </Alert>

        {lowTime && (
          <Alert variant="warning" role="status">
            <AlertDescription>{l.lowTimeWarning}</AlertDescription>
          </Alert>
        )}

        {expired && (
          <Alert variant="warning">
            <AlertTitle>{l.holdExpiredTitle}</AlertTitle>
            <AlertDescription>{l.holdExpiredBody}</AlertDescription>
          </Alert>
        )}

        {processing && (
          <Alert variant="info" role="status">
            <AlertTitle>{l.paymentProcessingTitle}</AlertTitle>
            <AlertDescription>{l.paymentProcessingBody}</AlertDescription>
          </Alert>
        )}

        {payment === "failed" && (
          <Alert variant="danger">
            <AlertTitle>{l.paymentFailedTitle}</AlertTitle>
            <AlertDescription>{l.paymentFailedBody}</AlertDescription>
          </Alert>
        )}

        {payment === "cancelled" && (
          <Alert variant="warning">
            <AlertTitle>{l.paymentCancelledTitle}</AlertTitle>
            <AlertDescription>{l.paymentCancelledBody}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onBack}
          >
            {l.back}
          </Button>
          {expired && (
            <Button
              type="button"
              disabled={busy}
              loading={renewing}
              loadingLabel={l.renewingHold}
              onClick={onRenew}
            >
              {l.renewHold}
            </Button>
          )}
          <Button
            type="button"
            disabled={payDisabled}
            loading={processing}
            loadingLabel={l.paymentProcessingTitle}
            onClick={() => onPay(outcome)}
          >
            {payment === "failed" || payment === "cancelled"
              ? l.retryPayment
              : l.payNow}
          </Button>
        </div>
      </div>

      <div
        className="space-y-3 rounded-[var(--radius-md)] border border-border bg-surface p-4"
        data-payment-simulation-controls
      >
        <h3 className="text-sm font-semibold text-foreground-strong">
          {l.simulationControls}
        </h3>
        <fieldset className="space-y-3" disabled={controlsDisabled}>
          <legend className="mb-2 text-sm font-medium text-foreground-muted">
            {l.paymentOutcomeLabel}
          </legend>
          <div className="flex flex-wrap gap-2">
            {outcomeOptions.map((option) => (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={outcome === option.value ? "primary" : "outline"}
                aria-pressed={outcome === option.value}
                disabled={controlsDisabled}
                onClick={() => setOutcome(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </fieldset>
        <div className="border-t border-border pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={controlsDisabled}
            onClick={onExpireNow}
          >
            {l.expireHoldNow}
          </Button>
        </div>
      </div>
    </div>
  );
}
