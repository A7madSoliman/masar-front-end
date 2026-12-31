import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CreditCard, Timer } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { SafeCardBrand } from "@/lib/api/booking";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import {
  SIMULATED_LOW_TIME_WARNING_MS,
  type SimulatedPaymentOutcome,
  type SubmitSimulatedPaymentInput,
} from "../model/checkout";
import type { JourneyHold, PaymentStatus } from "../model/journey";
import { isPaymentSimulationEnabled } from "../model/payment-simulation";

type Labels = AppMessages["deferred"]["booking"]["journey"];

const CARD_BRANDS: { value: SafeCardBrand; label: string }[] = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "amex", label: "Amex" },
];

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
  errorMessage,
  serverCardLast4Error,
  releaseErrorMessage,
  syncingHold = false,
  renewing,
  onPay,
  onCheckStatus,
  onExpireNow,
  onRenew,
  onBack,
}: {
  labels: Labels;
  hold: JourneyHold;
  payment: PaymentStatus;
  errorMessage?: string | null;
  serverCardLast4Error?: string | null;
  releaseErrorMessage?: string | null;
  syncingHold?: boolean;
  renewing: boolean;
  onPay: (
    outcome: SimulatedPaymentOutcome,
    paymentMethod?: SubmitSimulatedPaymentInput["paymentMethod"],
  ) => void;
  onCheckStatus?: () => void;
  onExpireNow: () => void;
  onRenew: () => void;
  onBack: () => void;
}) {
  const [outcome, setOutcome] = useState<SimulatedPaymentOutcome>("success");
  const [cardBrand, setCardBrand] = useState<SafeCardBrand>("visa");
  const [cardLast4, setCardLast4] = useState("4242");
  const [cardLast4Error, setCardLast4Error] = useState<string | null>(null);
  const cardLast4InputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => Date.now());
  const simulationEnabled = isPaymentSimulationEnabled();
  const effectiveOutcome: SimulatedPaymentOutcome = simulationEnabled
    ? outcome
    : "success";
  const processing = payment === "processing";
  const pending = payment === "pending";
  const reconciliationPending = payment === "reconciliationPending";
  const paymentLocked = processing || pending || reconciliationPending;
  const expired = hold.status === "expired" && !reconciliationPending;
  const busy = processing || renewing;
  const active = hold.status === "active";
  const remainingMs = active ? Math.max(0, hold.expiresAt - now) : 0;
  const lowTime =
    active &&
    remainingMs > 0 &&
    remainingMs <= SIMULATED_LOW_TIME_WARNING_MS &&
    !paymentLocked;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hold.holdId, hold.expiresAt]);

  useEffect(() => {
    if (active && !paymentLocked && !syncingHold && remainingMs <= 0) {
      onExpireNow();
    }
  }, [active, paymentLocked, syncingHold, remainingMs, onExpireNow]);

  const controlsDisabled = busy || !active || pending || reconciliationPending;
  const canCheckStatus = pending && Boolean(onCheckStatus);
  const payDisabled =
    busy || !active || reconciliationPending || (pending && !canCheckStatus);
  const outcomeOptions: {
    value: SimulatedPaymentOutcome;
    label: string;
  }[] = [
    { value: "success", label: l.paymentSuccessOption },
    { value: "failure", label: l.paymentFailureOption },
    { value: "cancellation", label: l.paymentCancellationOption },
  ];
  const warmHeader = lowTime || expired;

  const displayedCardLast4Error =
    cardLast4Error ?? serverCardLast4Error ?? null;

  function buildPaymentMethod(
    last4: string,
  ): NonNullable<SubmitSimulatedPaymentInput["paymentMethod"]> {
    return {
      type: "card",
      brand: cardBrand,
      last4,
    };
  }

  function handlePay() {
    if (pending && onCheckStatus) {
      onCheckStatus();
      return;
    }
    if (!/^\d{4}$/.test(cardLast4)) {
      setCardLast4Error(l.errors.cardLast4Invalid);
      cardLast4InputRef.current?.focus();
      return;
    }
    setCardLast4Error(null);
    onPay(effectiveOutcome, buildPaymentMethod(cardLast4));
  }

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

        <fieldset
          disabled={controlsDisabled}
          className="space-y-3 rounded-[var(--radius-sm)] border border-border bg-surface p-3.5"
        >
          <legend className="flex items-center gap-2 px-1 text-sm font-medium text-foreground-strong">
            <CreditCard
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            {l.cardDetailsTitle}
          </legend>
          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground-muted">
              {l.cardBrandLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              {CARD_BRANDS.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  shape="pill"
                  variant={cardBrand === option.value ? "primary" : "outline"}
                  aria-pressed={cardBrand === option.value}
                  disabled={controlsDisabled}
                  onClick={() => setCardBrand(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="max-w-xs">
            <FormField
              id="card-last4"
              label={l.cardLast4Label}
              hint={l.cardLast4Hint}
              error={displayedCardLast4Error}
            >
              <Input
                {...getFieldA11yProps("card-last4", {
                  hint: l.cardLast4Hint,
                  error: displayedCardLast4Error,
                })}
                ref={cardLast4InputRef}
                error={Boolean(displayedCardLast4Error)}
                surface="dark"
                type="text"
                inputMode="numeric"
                dir="ltr"
                maxLength={4}
                autoComplete="off"
                value={cardLast4}
                onChange={(event) => {
                  const next = event.target.value;
                  setCardLast4(next);
                  setCardLast4Error(
                    /^\d{4}$/.test(next) ? null : l.errors.cardLast4Invalid,
                  );
                }}
                onBlur={(event) =>
                  setCardLast4Error(
                    /^\d{4}$/.test(event.currentTarget.value)
                      ? null
                      : l.errors.cardLast4Invalid,
                  )
                }
              />
            </FormField>
          </div>
        </fieldset>

        {lowTime && (
          <Alert variant="warning" role="status">
            <AlertDescription>{l.lowTimeWarning}</AlertDescription>
          </Alert>
        )}

        {expired && (
          <Alert variant="warning">
            <AlertTitle>{l.holdExpiredTitle}</AlertTitle>
            <AlertDescription>
              {errorMessage || l.holdExpiredBody}
            </AlertDescription>
          </Alert>
        )}

        {releaseErrorMessage && (
          <Alert variant="danger" role="alert">
            <AlertDescription>{releaseErrorMessage}</AlertDescription>
          </Alert>
        )}

        {processing && (
          <Alert variant="info" role="status">
            <AlertTitle>{l.paymentProcessingTitle}</AlertTitle>
            <AlertDescription>{l.paymentProcessingBody}</AlertDescription>
          </Alert>
        )}

        {pending && (
          <Alert variant="warning" role="status">
            <AlertTitle>{l.paymentPendingTitle}</AlertTitle>
            <AlertDescription>
              {errorMessage || l.paymentPendingBody}
            </AlertDescription>
          </Alert>
        )}

        {reconciliationPending && (
          <Alert variant="warning" role="status">
            <AlertTitle>{l.paymentReconciliationTitle}</AlertTitle>
            <AlertDescription>
              {errorMessage || l.paymentReconciliationBody}
            </AlertDescription>
          </Alert>
        )}

        {payment === "failed" && (
          <Alert variant="danger">
            <AlertTitle>{l.paymentFailedTitle}</AlertTitle>
            <AlertDescription>
              {errorMessage || l.paymentFailedBody}
            </AlertDescription>
          </Alert>
        )}

        {payment === "cancelled" && (
          <Alert variant="warning">
            <AlertTitle>{l.paymentCancelledTitle}</AlertTitle>
            <AlertDescription>
              {errorMessage || l.paymentCancelledBody}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy || pending || reconciliationPending}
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
          {(!pending || canCheckStatus) && (
            <Button
              type="button"
              disabled={payDisabled}
              loading={processing}
              loadingLabel={l.paymentProcessingTitle}
              onClick={handlePay}
            >
              {pending
                ? l.checkPaymentStatus
                : payment === "failed" || payment === "cancelled"
                  ? l.retryPayment
                  : l.payNow}
            </Button>
          )}
        </div>
      </div>

      {simulationEnabled ? (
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
      ) : null}
    </div>
  );
}
