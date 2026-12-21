"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Link } from "@/lib/i18n/navigation";
import {
  AuthCardPrompt,
  AuthCardShell,
  AuthSuccessActions,
  authControlProps,
  authFieldProps,
} from "./auth-card-shell";
import { GoogleAuthButton, PasswordInput } from "./controls";
import {
  type AuthLabels,
  simulateAccess,
  validEmail,
  validPassword,
} from "./simulation";

const subscribe = () => () => {};
type Field = "email" | "password";
type Errors = Partial<Record<Field, string>>;
type Phase = "editing" | "login" | "google" | "failed" | "success";

const loginHeading =
  "text-[24px] leading-[1.5] font-medium tracking-[-0.03em] sm:text-[32px] sm:leading-10 sm:font-bold sm:tracking-normal";

export function Login({ labels }: { labels: AuthLabels }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [phase, setPhase] = useState<Phase>("editing");
  const [errors, setErrors] = useState<Errors>({});
  const [remember, setRemember] = useState(true);
  const [recoveryNote, setRecoveryNote] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = phase === "login" || phase === "google";
  const success = phase === "success";

  useEffect(() => {
    if (success) heading.current?.focus();
  }, [success]);

  async function start(operation: "login" | "google", email?: string) {
    if (busy) return;
    setErrors({});
    setPhase(operation);
    const customer = await simulateAccess(operation, email);
    setPhase(customer ? "success" : "failed");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || busy) return;
    // Look up controls by id so even native submission has no named data.
    const controls = event.currentTarget.elements;
    const input = (id: Field) => controls.namedItem(id) as HTMLInputElement;
    const email = input("email").value.trim();
    const password = input("password").value;
    const issues: Errors = {};
    if (!validEmail(email)) issues.email = labels.badEmail;
    if (!validPassword(password)) issues.password = labels.badPassword;
    const [first] = Object.keys(issues) as Field[];
    if (first) {
      setPhase("editing");
      setErrors(issues);
      input(first).focus();
      return;
    }
    void start("login", email);
  }

  return (
    <AuthCardShell
      brand={labels.brand}
      title={success ? labels.login.success : labels.login.title}
      subtitle={success ? labels.login.successBody : labels.login.subtitle}
      headingRef={heading}
      variant={success ? "status" : "form"}
      headingClassName={loginHeading}
      cardClassName="gap-6 sm:gap-8"
      footer={
        success ? undefined : (
          <AuthCardPrompt>
            {labels.login.noAccount}{" "}
            <Link
              href="/signup"
              className="font-bold text-brand-secondary hover:underline"
            >
              {labels.login.createAccount}
            </Link>
          </AuthCardPrompt>
        )
      }
    >
      {success ? (
        <AuthSuccessActions labels={labels} />
      ) : (
        <form
          method="dialog"
          noValidate
          onSubmit={submit}
          className="w-full sm:pt-8"
        >
          <fieldset
            disabled={!hydrated || busy}
            className="flex min-w-0 w-full flex-col items-center gap-6 sm:gap-10"
          >
            <div className="w-full space-y-4 sm:space-y-8">
              <FormField
                {...authFieldProps("email", labels.email, errors.email)}
              >
                <Input
                  {...authControlProps("email", { error: errors.email })}
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder={labels.emailPlaceholder}
                />
              </FormField>
              <FormField
                {...authFieldProps(
                  "password",
                  labels.password,
                  errors.password,
                )}
              >
                <PasswordInput
                  {...authControlProps("password", {
                    error: errors.password,
                    password: true,
                  })}
                  labels={labels}
                  autoComplete="current-password"
                  placeholder={labels.passwordPlaceholder}
                />
              </FormField>
              <div className="w-full space-y-3">
                <div className="flex w-full items-center justify-between gap-3">
                  <div className="-my-3 [&_label]:gap-2">
                    <Checkbox
                      id="remember"
                      checked={remember}
                      onChange={(event) => setRemember(event.target.checked)}
                      label={
                        <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] block text-base leading-7 font-normal text-black sm:text-lg sm:font-medium sm:leading-7">
                          {labels.login.remember}
                        </span>
                      }
                    />
                  </div>
                  <button
                    type="button"
                    aria-expanded={recoveryNote}
                    aria-controls={
                      recoveryNote ? "login-recovery-note" : undefined
                    }
                    onClick={() => setRecoveryNote((visible) => !visible)}
                    className="cursor-pointer rounded-sm text-start [text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-base leading-6 font-bold text-[#c39754] hover:underline sm:text-lg sm:leading-5"
                  >
                    {labels.login.forgot}
                  </button>
                </div>
                {recoveryNote && (
                  <p
                    id="login-recovery-note"
                    role="status"
                    className="w-full rounded-[var(--radius-sm)] border border-[#e5e7eb] bg-[#f8f9fb] px-4 py-3 text-start text-sm leading-5 text-[#5b5f62]"
                  >
                    {labels.login.forgotNote}
                  </p>
                )}
              </div>
            </div>
            {phase === "failed" && (
              <Alert variant="danger" surface="light">
                {labels.failed}
              </Alert>
            )}
            <div className="flex w-full flex-col items-center gap-1.5 sm:gap-3">
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-medium text-white hover:text-white active:text-white"
                loading={phase === "login"}
                loadingLabel={labels.busy}
              >
                {labels.login.submit}
              </Button>
              <div className="flex w-full items-center gap-3 text-xs leading-4 text-[#868b89] before:h-px before:flex-1 before:bg-[#e5e7eb] after:h-px after:flex-1 after:bg-[#e5e7eb] sm:text-sm sm:leading-5">
                {labels.or}
              </div>
              <GoogleAuthButton
                labels={labels}
                surface="light"
                busy={busy}
                className="h-10 min-h-10 whitespace-nowrap text-sm font-medium sm:h-11 sm:min-h-11 sm:text-base"
                onClick={() => void start("google")}
              />
            </div>
          </fieldset>
        </form>
      )}
    </AuthCardShell>
  );
}
