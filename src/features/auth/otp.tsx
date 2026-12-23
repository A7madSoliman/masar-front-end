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
  showHeader?: boolean;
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
      className="mx-auto flex w-full max-w-[420px] items-center justify-center gap-2 sm:gap-4"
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
            "size-10 shrink-0 rounded-full border bg-transparent p-0 text-center font-display text-lg leading-normal font-semibold tabular-nums focus:outline-none focus-visible:outline-none sm:size-11 sm:text-xl",
            surface === "dark"
              ? "border-brand-primary text-foreground-strong focus-visible:border-brand-primary focus-visible:shadow-[0_0_0_2px_rgba(219,184,130,0.28)]"
              : "border-[#c8952a] text-[#090909] focus-visible:border-[#c8952a] focus-visible:shadow-[0_0_0_2px_rgba(200,149,42,0.28)]",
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
  showHeader = true,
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
  const dark = surface === "dark";
  return (
    <form
      method="dialog"
      className={cn(
        "w-full text-center",
        dark
          ? "surface-dark mx-auto max-w-xl rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 text-foreground-strong shadow-[var(--shadow-gold-glow)] sm:p-6"
          : "surface-light text-[#08040b]",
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
      <div className="flex w-full flex-col items-center gap-4">
        {showHeader && (
          <div className="flex flex-col items-center gap-3 sm:gap-4">
            {showBrandMark && <BrandMark variant="emblem" brand={l.brand} />}
            <h2
              id="otp-title"
              className={cn(
                "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-[22px] leading-[30px] font-bold sm:text-[26px] sm:leading-[34px]",
                dark ? "text-foreground-strong" : "text-[#08040b]",
              )}
            >
              {l.verificationTitle}
            </h2>
            <p
              className={cn(
                "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] max-w-[440px] text-sm leading-5 sm:text-[15px] sm:leading-[22px]",
                dark ? "text-foreground-muted" : "text-[#5a5a5abf]",
              )}
            >
              {l.subtitle}
            </p>
          </div>
        )}
        <div className="flex w-full flex-col items-center gap-4 sm:gap-5 sm:pt-4">
          <div className="flex w-full max-w-[420px] flex-col items-center gap-3 sm:gap-4">
            <OtpCodeInput
              labels={l}
              surface={surface}
              inputs={inputs}
              invalid={!!error}
              onEdit={() => setFeedback(null)}
            />
            <div className="flex flex-col items-center gap-2">
              <p
                role="timer"
                dir="ltr"
                className={cn(
                  "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-base leading-normal font-medium tabular-nums",
                  dark ? "text-foreground-muted" : "text-[#86868a]",
                )}
              >
                {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                {String(seconds % 60).padStart(2, "0")}
              </p>
              <div
                className={cn(
                  "flex flex-wrap items-center justify-center gap-x-1 rounded-lg p-2 text-sm leading-4",
                  dark ? "text-foreground-muted" : "text-[#86868a]",
                )}
              >
                <span className="block [text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-sm leading-4">
                  {l.resendPrompt}
                </span>
                <Button
                  variant="link"
                  className={cn(
                    "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] block h-auto min-h-0 rounded-none p-0 text-base leading-6 font-bold",
                    dark
                      ? "text-brand-link"
                      : "text-[#86868a] hover:text-brand-secondary",
                  )}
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
            </div>
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              data-otp-feedback
              className={error || feedback === "resent" ? undefined : "sr-only"}
            >
              {error ? (
                <p
                  id="otp-error"
                  role="alert"
                  className={cn(
                    "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-sm leading-5",
                    dark ? "text-danger-dark-fg" : "text-danger-fg",
                  )}
                >
                  {error}
                </p>
              ) : feedback === "resent" ? (
                <p
                  className={cn(
                    "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-sm leading-5",
                    dark ? "text-foreground-muted" : "text-[#868b89]",
                  )}
                >
                  {l.resent}
                </p>
              ) : null}
            </div>
          </div>
          <Button
            type="submit"
            variant="secondary"
            size="lg"
            className="h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-semibold text-white hover:text-white active:text-white"
            disabled={busy || seconds === 0}
          >
            {l.verify}
          </Button>
        </div>
      </div>
    </form>
  );
}
