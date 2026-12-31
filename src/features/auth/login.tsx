"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { googleAuth, login } from "@/lib/api/auth";
import type { AuthUser } from "@/lib/api/auth";
import { Link, useRouter } from "@/lib/i18n/navigation";
import {
  AuthCardPrompt,
  AuthCardShell,
  AuthSessionLoading,
  AuthSessionUnavailable,
  AuthSuccessActions,
  authControlProps,
  authFieldProps,
} from "./auth-card-shell";
import { PasswordInput } from "./controls";
import { getDemoAccountCredentials } from "./demo-account";
import type { DemoAccountCredentials } from "./demo-account";
import { DemoAccountCard } from "./demo-account-card";
import { GoogleSignInControl } from "./google-sign-in-control";
import {
  formatLoginPasswordError,
  mapAuthError,
  mapAuthFieldErrors,
} from "./error-map";
import { useOptionalAuthSession } from "./session-context";
import { validEmail } from "./simulation";
import type { AuthLabels } from "./simulation";
import { useAuthReturnPath } from "./use-auth-return-path";
import { validateLoginPassword } from "@/lib/validation/fields";

const subscribe = () => () => {};
type Field = "email" | "password";
type Errors = Partial<Record<Field, string>>;
type Phase = "editing" | "login" | "google" | "failed" | "success";

const loginHeading =
  "text-[22px] leading-[30px] font-semibold tracking-[-0.02em] sm:text-[26px] sm:leading-[34px] sm:font-bold sm:tracking-normal";

export function Login({
  labels,
  locale = "en",
}: {
  labels: AuthLabels;
  locale?: string;
}) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const session = useOptionalAuthSession();
  const router = useRouter();
  const { returnPath, rawNext } = useAuthReturnPath(locale);
  const [phase, setPhase] = useState<Phase>("editing");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthUser | null>(
    null,
  );
  const [demoFilled, setDemoFilled] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const demoCredentials = getDemoAccountCredentials();
  const busy = phase === "login" || phase === "google";
  const success = phase === "success";
  const sessionStatus = session?.status;
  // An in-page login completion sets `authenticatedUser`; only direct visits
  // by an already-authenticated user should redirect away from /login.
  const inPageCompleted = authenticatedUser !== null || success;
  const sessionChecking = sessionStatus === "loading" && !inPageCompleted;
  const sessionUnavailable = sessionStatus === "error" && !inPageCompleted;
  const sessionRedirecting =
    sessionStatus === "authenticated" && !inPageCompleted;

  useEffect(() => {
    if (success) heading.current?.focus();
  }, [success]);

  useEffect(() => {
    if (!hydrated || sessionStatus !== "authenticated" || inPageCompleted) {
      return;
    }
    router.replace(returnPath ?? "/account");
  }, [hydrated, inPageCompleted, returnPath, router, sessionStatus]);

  async function submitLogin(email: string, password: string) {
    if (busy) return;
    setErrors({});
    setFormError(null);
    setPhase("login");
    try {
      const response = await login({
        email,
        password,
        rememberMe: remember,
      });
      setAuthenticatedUser(response.user);
      session?.setAuthenticatedUser(response.user);
      if (returnPath) {
        router.replace(returnPath);
        return;
      }
      setPhase("success");
    } catch (error) {
      const fieldErrors = mapAuthFieldErrors<Field>(
        error,
        ["email", "password"],
        labels,
      );
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        setPhase("editing");
        return;
      }
      setFormError(mapAuthError(error, labels));
      setPhase("failed");
    }
  }

  async function submitGoogleAuth(idToken: string) {
    if (busy) return;
    setErrors({});
    setFormError(null);
    setPhase("google");
    try {
      const response = await googleAuth({ idToken });
      setAuthenticatedUser(response.user);
      session?.setAuthenticatedUser(response.user);
      if (returnPath) {
        router.replace(returnPath);
        return;
      }
      setPhase("success");
    } catch (error) {
      setFormError(mapAuthError(error, labels));
      setPhase("failed");
    }
  }

  function handleGoogleError(message: string) {
    if (busy) return;
    setErrors({});
    setFormError(message);
    setPhase("failed");
  }

  function handleFillDemoCredentials(credentials: DemoAccountCredentials) {
    if (!hydrated || busy || !formRef.current) return;
    const controls = formRef.current.elements;
    const emailInput = controls.namedItem("email") as HTMLInputElement | null;
    const passwordInput = controls.namedItem(
      "password",
    ) as HTMLInputElement | null;
    if (emailInput) emailInput.value = credentials.email;
    if (passwordInput) passwordInput.value = credentials.password;
    setErrors({});
    setFormError(null);
    setPhase("editing");
    setDemoFilled(true);
    formRef.current
      .querySelector<HTMLButtonElement>('button[type="submit"]')
      ?.focus();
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
    const passwordIssue = validateLoginPassword(password);
    if (passwordIssue) {
      issues.password = formatLoginPasswordError(passwordIssue, labels);
    }
    const [first] = Object.keys(issues) as Field[];
    if (first) {
      setPhase("editing");
      setFormError(null);
      setErrors(issues);
      input(first).focus();
      return;
    }
    void submitLogin(email, password);
  }

  const hasCorporateAccess =
    (authenticatedUser?.memberships.length ?? 0) > 0 ||
    Boolean(session?.hasCorporateAccess);

  if (sessionChecking || sessionUnavailable || sessionRedirecting) {
    return (
      <AuthCardShell
        brand={labels.brand}
        title={labels.login.title}
        subtitle={labels.login.subtitle}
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

  return (
    <AuthCardShell
      brand={labels.brand}
      title={success ? labels.login.success : labels.login.title}
      subtitle={success ? labels.login.successBody : labels.login.subtitle}
      headingRef={heading}
      variant={success ? "status" : "form"}
      headingClassName={success ? undefined : loginHeading}
      cardClassName="gap-4 sm:gap-5"
      footer={
        success ? undefined : (
          <AuthCardPrompt>
            {labels.login.noAccount}{" "}
            <Link
              href={
                rawNext
                  ? { pathname: "/signup", query: { next: rawNext } }
                  : "/signup"
              }
              className="font-bold text-brand-secondary hover:underline"
            >
              {labels.login.createAccount}
            </Link>
          </AuthCardPrompt>
        )
      }
    >
      {success ? (
        <AuthSuccessActions
          labels={labels}
          hasCorporateAccess={hasCorporateAccess}
        />
      ) : (
        <form
          ref={formRef}
          method="dialog"
          noValidate
          onSubmit={submit}
          className="w-full sm:pt-4"
        >
          <fieldset
            disabled={!hydrated || busy}
            className="flex min-w-0 w-full flex-col items-center gap-4 sm:gap-5"
          >
            <div className="w-full space-y-3 sm:space-y-4">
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
              <div className="flex w-full items-center justify-between gap-3">
                <div className="-my-2 [&_label]:gap-2">
                  <Checkbox
                    id="remember"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    label={
                      <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] block text-sm leading-5 font-normal text-black sm:text-[15px] sm:leading-[22px] sm:font-medium">
                        {labels.login.remember}
                      </span>
                    }
                  />
                </div>
                <Link
                  href="/forgot-password"
                  className="rounded-sm text-start [text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-sm leading-5 font-semibold text-[#c39754] hover:underline sm:text-[15px] sm:leading-[22px]"
                >
                  {labels.login.forgot}
                </Link>
              </div>
            </div>
            {phase === "failed" && formError && (
              <Alert variant="danger" surface="light">
                {formError}
              </Alert>
            )}
            <div className="flex w-full flex-col items-center gap-1.5 sm:gap-2">
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-medium text-white hover:text-white active:text-white"
                loading={phase === "login"}
                loadingLabel={labels.busy}
              >
                {labels.login.submit}
              </Button>
              <div className="flex w-full items-center gap-3 text-xs leading-4 text-[#868b89] before:h-px before:flex-1 before:bg-[#e5e7eb] after:h-px after:flex-1 after:bg-[#e5e7eb] sm:text-sm sm:leading-5">
                {labels.or}
              </div>
              <GoogleSignInControl
                labels={labels}
                locale={locale}
                surface="light"
                busy={busy}
                className="h-10 min-h-10 whitespace-nowrap text-sm font-medium sm:h-[42px] sm:min-h-[42px] sm:text-[15px]"
                onCredential={(idToken) => submitGoogleAuth(idToken)}
                onError={handleGoogleError}
              />
            </div>
            {demoCredentials ? (
              <DemoAccountCard
                credentials={demoCredentials}
                labels={labels.login.demo}
                disabled={!hydrated || busy}
                filled={demoFilled}
                onFill={handleFillDemoCredentials}
              />
            ) : null}
          </fieldset>
        </form>
      )}
    </AuthCardShell>
  );
}
