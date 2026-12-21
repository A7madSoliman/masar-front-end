"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Link } from "@/lib/i18n/navigation";
import {
  AuthCardShell,
  authControlProps,
  authFieldProps,
} from "./auth-card-shell";
import { PasswordInput } from "./controls";
import { OtpVerificationPanel } from "./otp";
import {
  type AuthLabels,
  passwordsMatch,
  simulatePasswordReset,
  simulateRecoveryRequest,
  validEmail,
  validPassword,
} from "./simulation";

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
  "text-[24px] leading-[1.5] font-medium tracking-[-0.03em] text-black sm:text-[32px] sm:leading-10 sm:font-bold sm:tracking-normal";
const otpHeading =
  "text-2xl leading-[1.3] font-bold text-[#08040b] sm:text-[32px] sm:leading-normal";
const resetHeading =
  "text-[24px] leading-[1.5] font-medium tracking-[-0.03em] text-black sm:text-[32px] sm:leading-normal sm:font-bold sm:tracking-normal sm:text-[#08040b]";
const successHeading =
  "text-[20px] leading-8 font-medium text-[#090909] sm:text-2xl sm:leading-8 sm:font-medium";
const recoverySubtitle =
  "text-[#86868a] sm:text-xl sm:leading-8 sm:text-[#5a5a5abf]";
const otpSubtitle = "text-[#5a5a5abf] sm:text-xl sm:leading-8";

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
      className="size-[240px] shrink-0"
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
  const [phase, setPhase] = useState<Phase>("email");
  const [emailErrors, setEmailErrors] = useState<EmailErrors>({});
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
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

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || busy) return;
    // Look up controls by id so even native submission has no named data.
    const controls = event.currentTarget.elements;
    const emailInput = controls.namedItem("email") as HTMLInputElement;
    const email = emailInput.value.trim();
    if (!validEmail(email)) {
      setPhase("email");
      setEmailErrors({ email: labels.badEmail });
      emailInput.focus();
      return;
    }
    setEmailErrors({});
    setPhase("requesting");
    const ok = await simulateRecoveryRequest(email);
    setPhase(ok ? "otp" : "requestFailed");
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
    if (!validPassword(password)) issues.password = labels.badPassword;
    if (!passwordsMatch(password, confirmPassword)) {
      issues.confirmPassword = labels.mismatch;
    }
    const [first] = Object.keys(issues) as PasswordField[];
    if (first) {
      setPhase("password");
      setPasswordErrors(issues);
      input(first).focus();
      return;
    }
    setPasswordErrors({});
    setPhase("resetting");
    await simulatePasswordReset();
    setPhase("success");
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
          onVerified={() => {
            setPasswordErrors({});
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
          className="w-full sm:pt-8"
        >
          <fieldset
            disabled={!hydrated || busy}
            className="flex min-w-0 w-full flex-col items-center gap-6 sm:gap-10"
          >
            <div className="w-full space-y-4 sm:space-y-10">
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
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-medium text-white hover:text-white active:text-white sm:font-semibold"
              loading={phase === "resetting"}
              loadingLabel={labels.busy}
            >
              {labels.verify}
            </Button>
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
        cardClassName="rounded-[16px] border-[0.5px] border-solid border-[#d9d9d9] p-6 shadow-[0_2px_7.5px_rgba(0,0,0,0.05)] sm:min-h-[540px] sm:justify-center sm:px-6 sm:py-10"
        contentClassName="gap-8 sm:gap-10 sm:px-6 sm:pt-8"
        headerClassName="gap-6 sm:gap-10"
      >
        <Link
          href="/login"
          className={buttonVariants({
            variant: "secondary",
            size: "lg",
            className:
              "h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-semibold text-white hover:text-white active:text-white",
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
        className="w-full sm:pt-8"
      >
        <fieldset
          disabled={!hydrated || busy}
          className="flex min-w-0 w-full flex-col items-center gap-6 sm:gap-10"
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
          {phase === "requestFailed" && (
            <Alert variant="danger" surface="light">
              {labels.failed}
            </Alert>
          )}
          <Button
            type="submit"
            variant="secondary"
            size="lg"
            className="h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-medium text-white hover:text-white active:text-white sm:font-semibold"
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
