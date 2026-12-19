import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  SIMULATED_LOW_TIME_WARNING_MS,
  type SimulatedPaymentOutcome,
} from "./checkout";
import type { JourneyHold, PaymentStatus } from "./journey";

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

  return (
    <div className="space-y-5">
      <Alert variant="info">
        <AlertDescription>{l.simulationCheckoutNotice}</AlertDescription>
      </Alert>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-gold p-4">
        {active ? (
          <>
            <Badge variant="success">{l.holdActiveLabel}</Badge>
            <p className="text-sm text-foreground-muted">
              {l.holdExpiresIn}{" "}
              <span
                role="timer"
                dir="ltr"
                className="font-semibold text-foreground"
              >
                {formatRemaining(remainingMs)}
              </span>
            </p>
          </>
        ) : (
          <Badge variant="warning">{l.holdExpiredTitle}</Badge>
        )}
      </div>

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

      <fieldset className="space-y-3" disabled={controlsDisabled}>
        <legend className="mb-2 text-sm font-semibold">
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

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onBack}
        >
          {l.back}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={controlsDisabled}
          onClick={onExpireNow}
        >
          {l.expireHoldNow}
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
  );
}
