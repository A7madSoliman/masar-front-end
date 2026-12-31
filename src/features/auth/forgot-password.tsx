"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { forgotPassword, resetPassword } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import { resolvePostLoginDestination } from "@/lib/auth/post-login-redirect";
import { Link, useRouter } from "@/lib/i18n/navigation";
import {
  AuthCardShell,
  AuthSessionLoading,
  AuthSessionUnavailable,
  authControlProps,
  authFieldProps,
} from "./auth-card-shell";
import { PasswordInput } from "./controls";
import {
  formatStrongPasswordError,
  mapAuthError,
  mapAuthFieldErrors,
} from "./error-map";
import { OtpVerificationPanel } from "./otp";
import { useOptionalAuthSession } from "./session-context";
import { passwordsMatch, validEmail } from "./simulation";
import type { AuthLabels } from "./simulation";
import { validateStrongPassword } from "@/lib/validation/fields";

const subscribe = () => () => {};
type EmailErrors = { email?: string };
type PasswordField = "password" | "confirmPassword";
type PasswordErrors = Partial<Record<PasswordField, string>>;
type Phase =
  | "email"
  | "requesting"
  | "requestFailed"
  | "otp"
  | "password"
  | "resetting"
  | "success";

const stepOneHeading =
  "text-[22px] leading-[30px] font-semibold tracking-[-0.02em] text-black sm:text-[26px] sm:leading-[34px] sm:font-bold sm:tracking-normal";
const otpHeading =
  "text-[22px] leading-[30px] font-semibold text-[#08040b] sm:text-[26px] sm:leading-[34px] sm:font-bold";
const resetHeading =
  "text-[22px] leading-[30px] font-semibold tracking-[-0.02em] text-black sm:text-[26px] sm:leading-[34px] sm:font-bold sm:tracking-normal sm:text-[#08040b]";
const successHeading =
  "text-xl leading-7 font-semibold text-[#090909] sm:text-2xl sm:leading-8 sm:font-semibold";
const recoverySubtitle =
  "text-sm leading-5 text-[#86868a] sm:text-[15px] sm:leading-[22px] sm:text-[#5a5a5abf]";
const otpSubtitle =
  "text-sm leading-5 text-[#5a5a5abf] sm:text-[15px] sm:leading-[22px]";

// 10-lobe smooth scalloped rosette centered at (120, 120).
const SEAL_PATH = (() => {
  const cx = 120;
  const cy = 120;
  const lobes = 10;
  const steps = lobes * 2;
  const points: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i * Math.PI) / lobes;
    const radius = i % 2 === 0 ? 76.5 : 68.2;
    points.push([
      +(cx + radius * Math.cos(angle)).toFixed(2),
      +(cy + radius * Math.sin(angle)).toFixed(2),
    ]);
  }
  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    +((a[0] + b[0]) / 2).toFixed(2),
    +((a[1] + b[1]) / 2).toFixed(2),
  ];
  const start = mid(points[steps - 1]!, points[0]!);
  const segments = [`M ${start[0]} ${start[1]}`];
  for (let i = 0; i < steps; i++) {
    const current = points[i]!;
    const next = points[(i + 1) % steps]!;
    const end = mid(current, next);
    segments.push(`Q ${current[0]} ${current[1]} ${end[0]} ${end[1]}`);
  }
  segments.push("Z");
  return segments.join(" ");
})();

const HALO_TICKS: [number, number, number, number][] = [
  [114.5, 16, 125.5, 16],
  [114.5, 224, 125.5, 224],
  [224, 114.5, 224, 125.5],
  [16, 114.5, 16, 125.5],
  [189.6, 42.6, 197.4, 50.4],
  [42.6, 50.4, 50.4, 42.6],
  [197.4, 189.6, 189.6, 197.4],
  [42.6, 189.6, 50.4, 197.4],
];

function RecoverySuccessBadge() {
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 240 240"
      width={240}
      height={240}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="size-36 shrink-0 sm:size-44"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="16"
          y1="120"
          x2="224"
          y2="120"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#bf904e" />
          <stop offset="68%" stopColor="#d6b373" />
          <stop offset="100%" stopColor="#c39553" />
        </linearGradient>
      </defs>
      <path d={SEAL_PATH} fill={`url(#${gradientId})`} />
      <path
        d="M89 121 L110 142 L151 101"
        stroke="#ffffff"
        strokeWidth={19}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
      {HALO_TICKS.map(([x1, y1, x2, y2], index) => (
        <line
          key={index}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={`url(#${gradientId})`}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

export function ForgotPassword({ labels }: { labels: AuthLabels }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const session = useOptionalAuthSession();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("email");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [emailErrors, setEmailErrors] = useState<EmailErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
  const [resetError, setResetError] = useState<string | null>(null);
  const [offerBackToCode, setOfferBackToCode] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = phase === "requesting" || phase === "resetting";

  useEffect(() => {
    if (phase === "requestFailed") {
      emailInput.current?.focus();
    } else if (phase === "password" || phase === "success") {
      heading.current?.focus();
    }
  }, [phase]);

  const sessionStatus = session?.status;
  const sessionUser = session?.user;
  const sessionChecking = sessionStatus === "loading";
  const sessionUnavailable = sessionStatus === "error";
  const sessionRedirecting = sessionStatus === "authenticated";

  useEffect(() => {
    if (sessionRedirecting) {
      router.replace(resolvePostLoginDestination(sessionUser));
    }
  }, [router, sessionRedirecting, sessionUser]);

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || busy) return;
    // Look up controls by id so even native submission has no named data.
    const controls = event.currentTarget.elements;
    const input = controls.namedItem("email") as HTMLInputElement;
    const email = input.value.trim().toLowerCase();
    if (!validEmail(email)) {
      setPhase("email");
      setRequestError(null);
      setEmailErrors({ email: labels.badEmail });
      input.focus();
      return;
    }
    setEmailErrors({});
    setRequestError(null);
    setPhase("requesting");
    try {
      await forgotPassword({ email });
      setRecoveryEmail(email);
      setPhase("otp");
    } catch (error) {
      if (
        error instanceof ApiClientError &&
        error.code === "DEMO_ACCOUNT_RESTRICTED"
      ) {
        setRecoveryEmail(email);
        setPhase("otp");
        return;
      }
      const fieldErrors = mapAuthFieldErrors<"email">(error, ["email"], labels);
      if (fieldErrors.email) {
        setEmailErrors(fieldErrors);
        setPhase("email");
        return;
      }
      setRequestError(mapAuthError(error, labels));
      setPhase("requestFailed");
    }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || busy) return;
    // Look up controls by id so even native submission has no named data.
    const controls = event.currentTarget.elements;
    const input = (id: PasswordField) =>
      controls.namedItem(id) as HTMLInputElement;
    const password = input("password").value;
    const confirmPassword = input("confirmPassword").value;
    const issues: PasswordErrors = {};
    const passwordIssue = validateStrongPassword(password);
    if (passwordIssue) {
      issues.password = formatStrongPasswordError(passwordIssue, labels);
    }
    if (!passwordsMatch(password, confirmPassword)) {
      issues.confirmPassword = labels.mismatch;
    }
    const [first] = Object.keys(issues) as PasswordField[];
    if (first) {
      setPhase("password");
      setResetError(null);
      setOfferBackToCode(false);
      setPasswordErrors(issues);
      input(first).focus();
      return;
    }
    setPasswordErrors({});
    setResetError(null);
    setOfferBackToCode(false);
    setPhase("resetting");
    try {
      await resetPassword({
        email: recoveryEmail,
        code: otpCode,
        newPassword: password,
      });
      setRecoveryEmail("");
      setOtpCode("");
      session?.setAuthenticatedUser(null);
      setPhase("success");
    } catch (error) {
      const fieldErrors = mapAuthFieldErrors<PasswordField>(
        error,
        ["password"],
        labels,
        { newPassword: "password" },
      );
      if (Object.keys(fieldErrors).length > 0) {
        setPasswordErrors(fieldErrors);
        setPhase("password");
        return;
      }
      const isDemoRestricted =
        error instanceof ApiClientError &&
        error.code === "DEMO_ACCOUNT_RESTRICTED";
      const isCodeIssue =
        isDemoRestricted ||
        (error instanceof ApiClientError &&
          (error.code === "INVALID_OR_EXPIRED_CODE" ||
            error.code === "OTP_MAX_ATTEMPTS_EXCEEDED" ||
            Boolean(error.fieldErrors?.code)));
      setOfferBackToCode(isCodeIssue);
      setResetError(
        isDemoRestricted ? labels.invalidCode : mapAuthError(error, labels),
      );
      setPhase("password");
    }
  }

  if (sessionChecking || sessionUnavailable || sessionRedirecting) {
    return (
      <AuthCardShell
        brand={labels.brand}
        title={labels.recovery.title}
        subtitle={labels.recovery.subtitle}
        variant="status"
        cardClassName="gap-4 sm:gap-5"
      >
        {sessionUnavailable ? (
          <AuthSessionUnavailable
            message={labels.sessionUnavailable}
            retryLabel={labels.sessionRetry}
            onRetry={() => void session?.refreshSession()}
          />
        ) : (
          <AuthSessionLoading message={labels.checkingSession} />
        )}
      </AuthCardShell>
    );
  }

  if (phase === "otp") {
    return (
      <AuthCardShell
        brand={labels.brand}
        title={labels.verificationTitle}
        subtitle={labels.subtitle}
        headingRef={heading}
        headingClassName={otpHeading}
        subtitleClassName={otpSubtitle}
      >
        <OtpVerificationPanel
          labels={labels}
          surface="light"
          showHeader={false}
          onVerifyCode={(code) => {
            setOtpCode(code);
          }}
          onResendCode={async () => {
            await forgotPassword({ email: recoveryEmail });
          }}
          onVerified={() => {
            setPasswordErrors({});
            setResetError(null);
            setOfferBackToCode(false);
            setPhase("password");
          }}
        />
      </AuthCardShell>
    );
  }

  if (phase === "password" || phase === "resetting") {
    return (
      <AuthCardShell
        brand={labels.brand}
        title={labels.recovery.resetTitle}
        subtitle={labels.recovery.resetSubtitle}
        headingRef={heading}
        headingClassName={resetHeading}
        subtitleClassName={recoverySubtitle}
      >
        <form
          method="dialog"
          noValidate
          onSubmit={(event) => void submitPassword(event)}
          className="w-full sm:pt-4"
        >
          <fieldset
            disabled={!hydrated || busy}
            className="flex min-w-0 w-full flex-col items-center gap-4 sm:gap-5"
          >
            <div className="w-full space-y-3 sm:space-y-4">
              <FormField
                {...authFieldProps(
                  "password",
                  labels.password,
                  passwordErrors.password,
                )}
              >
                <PasswordInput
                  {...authControlProps("password", {
                    error: passwordErrors.password,
                    password: true,
                  })}
                  labels={labels}
                  autoComplete="new-password"
                  enterKeyHint="next"
                  placeholder={labels.passwordPlaceholder}
                />
              </FormField>
              <FormField
                {...authFieldProps(
                  "confirmPassword",
                  labels.confirmPassword,
                  passwordErrors.confirmPassword,
                )}
              >
                <PasswordInput
                  {...authControlProps("confirmPassword", {
                    error: passwordErrors.confirmPassword,
                    password: true,
                  })}
                  labels={labels}
                  autoComplete="new-password"
                  enterKeyHint="done"
                  placeholder={labels.confirmPlaceholder}
                />
              </FormField>
            </div>
            {resetError && (
              <Alert variant="danger" surface="light">
                {resetError}
              </Alert>
            )}
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-medium text-white hover:text-white active:text-white sm:font-semibold"
              loading={phase === "resetting"}
              loadingLabel={labels.busy}
            >
              {labels.verify}
            </Button>
            {offerBackToCode && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-semibold"
                onClick={() => {
                  setResetError(null);
                  setOfferBackToCode(false);
                  setPhase("otp");
                }}
              >
                {labels.recovery.backToCode}
              </Button>
            )}
          </fieldset>
        </form>
      </AuthCardShell>
    );
  }

  if (phase === "success") {
    return (
      <AuthCardShell
        brand={labels.brand}
        emblem={<RecoverySuccessBadge />}
        title={labels.recovery.successTitle}
        headingRef={heading}
        variant="status"
        headingClassName={successHeading}
        cardClassName="sm:justify-center"
        contentClassName="sm:gap-6"
        headerClassName="sm:gap-5"
      >
        <Link
          href="/login"
          className={buttonVariants({
            variant: "secondary",
            size: "lg",
            className:
              "h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-semibold text-white hover:text-white active:text-white",
          })}
        >
          {labels.recovery.backToLogin}
        </Link>
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      brand={labels.brand}
      title={labels.recovery.title}
      subtitle={labels.recovery.subtitle}
      headingRef={heading}
      headingClassName={stepOneHeading}
      subtitleClassName={recoverySubtitle}
    >
      <form
        method="dialog"
        noValidate
        onSubmit={(event) => void submitEmail(event)}
        className="w-full sm:pt-4"
      >
        <fieldset
          disabled={!hydrated || busy}
          className="flex min-w-0 w-full flex-col items-center gap-4 sm:gap-5"
        >
          <div className="w-full">
            <FormField
              {...authFieldProps("email", labels.email, emailErrors.email)}
            >
              <Input
                {...authControlProps("email", { error: emailErrors.email })}
                ref={emailInput}
                type="email"
                dir="ltr"
                autoComplete="email"
                spellCheck={false}
                enterKeyHint="done"
                placeholder={labels.emailPlaceholder}
              />
            </FormField>
          </div>
          {phase === "requestFailed" && requestError && (
            <Alert variant="danger" surface="light">
              {requestError}
            </Alert>
          )}
          <Button
            type="submit"
            variant="secondary"
            size="lg"
            className="h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-medium text-white hover:text-white active:text-white sm:font-semibold"
            loading={phase === "requesting"}
            loadingLabel={labels.busy}
          >
            {labels.recovery.sendCode}
          </Button>
        </fieldset>
      </form>
    </AuthCardShell>
  );
}
