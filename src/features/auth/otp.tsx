"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { checkCode, OTP_SECONDS, type AuthLabels } from "./simulation";

type PanelProps = {
  labels: AuthLabels;
  surface?: "light" | "dark";
  showBrandMark?: boolean;
  busy?: boolean;
  onVerified: () => void;
};

export function OtpCodeInput({
  labels,
  surface,
  inputs,
  invalid,
  onEdit,
}: Pick<PanelProps, "labels" | "surface"> & {
  inputs: RefObject<(HTMLInputElement | null)[]>;
  invalid: boolean;
  onEdit: () => void;
}) {
  function populate(value: string) {
    if (!/^[0-9]{6}$/.test(value)) return;
    inputs.current.forEach((input, i) => {
      if (input) input.value = value.charAt(i);
    });
    inputs.current[5]?.focus();
    onEdit();
  }
  return (
    <div
      dir="ltr"
      role="group"
      aria-label={labels.code}
      className="mx-auto flex max-w-[488px] justify-between gap-1"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          id={`otp-${i + 1}`}
          ref={(input) => {
            inputs.current[i] = input;
          }}
          aria-label={labels.digit.replace("{index}", String(i + 1))}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? "otp-error" : undefined}
          dir="ltr"
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          className={cn(
            "aspect-square w-full min-w-0 max-w-12 rounded-full border bg-transparent text-center text-xl font-medium tabular-nums",
            surface === "dark" ? "border-brand-primary" : "border-brand-link",
          )}
          onFocus={(e) => e.currentTarget.select()}
          onPaste={(e) => {
            e.preventDefault();
            populate(e.clipboardData.getData("text").trim());
          }}
          onChange={(e) => {
            const input = e.currentTarget;
            const value = input.value;
            input.value = /^[0-9]$/.test(value) ? value : "";
            if (value.length === 6) populate(value);
            else if (input.value) inputs.current[i + 1]?.focus();
            onEdit();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !e.currentTarget.value) {
              e.preventDefault();
              const previous = inputs.current[i - 1];
              if (previous) {
                previous.value = "";
                previous.focus();
                onEdit();
              }
            }
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              inputs.current[i + (e.key === "ArrowLeft" ? -1 : 1)]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}

function newDeadline() {
  return Date.now() + OTP_SECONDS * 1000;
}

export function OtpVerificationPanel({
  labels: l,
  surface = "light",
  showBrandMark = false,
  onVerified,
  busy = false,
}: PanelProps) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const [deadline, setDeadline] = useState(newDeadline);
  const [seconds, setSeconds] = useState(OTP_SECONDS);
  const [feedback, setFeedback] = useState<"invalidCode" | "resent" | null>(
    null,
  );
  useEffect(() => {
    inputs.current[0]?.focus();
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  const error =
    seconds === 0
      ? l.expired
      : feedback === "invalidCode"
        ? l.invalidCode
        : null;
  return (
    <form
      method="dialog"
      className={cn(
        "text-center text-foreground-strong",
        surface === "dark"
          ? "surface-dark mx-auto max-w-xl rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 shadow-[var(--shadow-gold-glow)] sm:p-6"
          : "surface-light",
      )}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !seconds) return;
        const result = checkCode(
          inputs.current.map((input) => input?.value).join(""),
          deadline,
        );
        if (result === "expired") setSeconds(0);
        else if (result === "invalidCode") {
          setFeedback(result);
          const field =
            inputs.current.find((input) => !input?.value) ?? inputs.current[0];
          field?.focus();
          field?.select();
        } else onVerified();
      }}
    >
      <div className="space-y-6">
        {showBrandMark && (
          <BrandMark
            brand={l.brand}
            className="justify-center sm:h-[78px] [&>span]:text-brand-link"
          />
        )}
        <h2
          id="otp-title"
          className="text-2xl font-semibold sm:text-[2rem] sm:leading-10"
        >
          {l.verificationTitle}
        </h2>
        <p className="text-foreground-muted sm:text-lg">{l.subtitle}</p>
      </div>
      <div className="mt-8 sm:mt-12">
        <OtpCodeInput
          labels={l}
          surface={surface}
          inputs={inputs}
          invalid={!!error}
          onEdit={() => setFeedback(null)}
        />
        <p role="timer" dir="ltr" className="mt-6 tabular-nums">
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:
          {String(seconds % 60).padStart(2, "0")}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-2 text-foreground-muted">
          {l.resendPrompt}
          <Button
            variant="link"
            className="min-h-11"
            disabled={busy || seconds > 0}
            onClick={() => {
              inputs.current.forEach((input) => {
                if (input) input.value = "";
              });
              setFeedback("resent");
              setSeconds(OTP_SECONDS);
              setDeadline(newDeadline());
            }}
          >
            {l.resend}
          </Button>
        </div>
        {error ? (
          <p
            id="otp-error"
            role="alert"
            className={
              surface === "dark" ? "text-danger-dark-fg" : "text-danger-fg"
            }
          >
            {error}
          </p>
        ) : (
          feedback === "resent" && <p role="status">{l.resent}</p>
        )}
      </div>
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        className="mt-6 w-full text-lg sm:mt-10"
        disabled={busy || seconds === 0}
      >
        {l.verify}
      </Button>
    </form>
  );
}
