"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  googleAuth,
  resendVerificationOtp,
  signup,
  verifyEmail,
} from "@/lib/api/auth";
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
import { PasswordInput, PhoneInput } from "./controls";
import { GoogleSignInControl } from "./google-sign-in-control";
import {
  formatFullNameError,
  formatStrongPasswordError,
  mapAuthError,
  mapAuthFieldErrors,
} from "./error-map";
import { OtpVerificationPanel } from "./otp";
import { useOptionalAuthSession } from "./session-context";
import { passwordsMatch, validEmail } from "./simulation";
import type { AuthLabels } from "./simulation";
import { useAuthReturnPath } from "./use-auth-return-path";
import {
  validateFullName,
  validateStrongPassword,
} from "@/lib/validation/fields";
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  formatPhoneError,
  validatePhoneNumber,
} from "@/lib/validation/phone";

const subscribe = () => () => {};
type Field = "fullName" | "email" | "phone" | "password" | "confirmPassword";
type Errors = Partial<Record<Field, string>>;
type Phase =
  "editing" | "register" | "google" | "failed" | "verification" | "success";

export function Signup({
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
  const [countryCode, setCountryCode] = useState<string>(
    DEFAULT_PHONE_COUNTRY_CODE,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<AuthUser | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const closingForSuccessRef = useRef(false);
  const busy = phase === "register" || phase === "google";
  const success = phase === "success";
  const sessionStatus = session?.status;
  // An in-page signup/verification completion sets `verifiedUser` or advances
  // the phase; only direct visits by an authenticated user should redirect.
  const inPageCompleted =
    verifiedUser !== null || phase === "verification" || success;
  const sessionChecking = sessionStatus === "loading" && !inPageCompleted;
  const sessionUnavailable = sessionStatus === "error" && !inPageCompleted;
  const sessionRedirecting =
    sessionStatus === "authenticated" && !inPageCompleted;

  useLayoutEffect(() => {
    if (phase === "verification") dialog.current?.showModal();
  }, [phase]);

  useEffect(() => {
    if (success) heading.current?.focus();
  }, [success]);

  useEffect(() => {
    if (!hydrated || sessionStatus !== "authenticated" || inPageCompleted) {
      return;
    }
    router.replace(returnPath ?? "/account");
  }, [hydrated, inPageCompleted, returnPath, router, sessionStatus]);

  async function submitSignup(payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) {
    if (busy) return;
    setErrors({});
    setFormError(null);
    setPhase("register");
    try {
      const response = await signup(payload);
      session?.setAuthenticatedUser(response.user);
      setVerifiedUser(response.user);
      closingForSuccessRef.current = false;
      setPhase("verification");
    } catch (error) {
      const fieldErrors = mapAuthFieldErrors<Field>(
        error,
        ["fullName", "email", "phone", "password"],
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
      session?.setAuthenticatedUser(response.user);
      setVerifiedUser(response.user);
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || busy) return;
    // Look up controls by id so even native submission has no named data.
    const controls = event.currentTarget.elements;
    const input = (id: Field) => controls.namedItem(id) as HTMLInputElement;
    const fullName = input("fullName").value.trim();
    const email = input("email").value.trim();
    const password = input("password").value;
    const issues: Errors = {};
    const fullNameIssue = validateFullName(fullName, { required: true });
    if (fullNameIssue) {
      issues.fullName = formatFullNameError(fullNameIssue, labels);
    }
    if (!validEmail(email)) issues.email = labels.badEmail;
    const phoneResult = validatePhoneNumber(input("phone").value, {
      countryCode,
      required: true,
    });
    if (!phoneResult.ok) {
      issues.phone = formatPhoneError(phoneResult, {
        required: labels.phoneRequired,
        invalid: labels.badPhone,
        invalidForCountry: labels.phoneInvalidForCountry,
      });
    }
    const passwordIssue = validateStrongPassword(password);
    if (passwordIssue) {
      issues.password = formatStrongPasswordError(passwordIssue, labels);
    }
    if (!passwordsMatch(password, input("confirmPassword").value)) {
      issues.confirmPassword = labels.mismatch;
    }
    const [first] = Object.keys(issues) as Field[];
    if (first) {
      setPhase("editing");
      setFormError(null);
      setErrors(issues);
      input(first).focus();
      return;
    }
    if (!phoneResult.ok) return;
    void submitSignup({
      fullName,
      email,
      phone: phoneResult.e164,
      password,
    });
  }

  function field(id: Field) {
    return authFieldProps(id, labels[id], errors[id]);
  }

  function control(id: Field) {
    return authControlProps(id, {
      error: errors[id],
      password: id === "password" || id === "confirmPassword",
    });
  }

  const hasCorporateAccess =
    (verifiedUser?.memberships.length ?? 0) > 0 ||
    Boolean(session?.hasCorporateAccess);

  if (sessionChecking || sessionUnavailable || sessionRedirecting) {
    return (
      <AuthCardShell
        brand={labels.brand}
        title={
          <>
            <span className="block">{labels.welcome}</span>{" "}
            <span className="block">{labels.welcomeLead}</span>
          </>
        }
        subtitle={labels.description}
        variant="status"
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
    <>
      <AuthCardShell
        brand={labels.brand}
        title={
          success ? (
            labels.success
          ) : (
            <>
              <span className="block">{labels.welcome}</span>{" "}
              <span className="block">{labels.welcomeLead}</span>
            </>
          )
        }
        subtitle={success ? labels.successBody : labels.description}
        headingRef={heading}
        variant={success ? "status" : "form"}
        cardClassName={success ? undefined : "sm:gap-3.5 sm:py-4"}
        contentClassName={success ? undefined : "sm:gap-3"}
        headerClassName={success ? undefined : "sm:gap-2"}
        footer={
          success ? undefined : (
            <AuthCardPrompt>
              {labels.existing}{" "}
              <Link
                href={
                  rawNext
                    ? { pathname: "/login", query: { next: rawNext } }
                    : "/login"
                }
                className="font-bold text-brand-secondary hover:underline"
              >
                {labels.loginLink}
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
            method="dialog"
            noValidate
            onSubmit={submit}
            className="w-full sm:pt-1"
          >
            <fieldset
              disabled={!hydrated || busy}
              className="flex min-w-0 w-full flex-col items-center gap-3 sm:gap-3.5"
            >
              <div className="w-full space-y-2.5 sm:space-y-3">
                <FormField {...field("fullName")}>
                  <Input
                    {...control("fullName")}
                    type="text"
                    autoComplete="name"
                    placeholder={labels.fullNamePlaceholder}
                  />
                </FormField>
                <FormField {...field("email")}>
                  <Input
                    {...control("email")}
                    ref={emailInput}
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={labels.emailPlaceholder}
                  />
                </FormField>
                <FormField {...field("phone")}>
                  <PhoneInput
                    {...control("phone")}
                    labels={labels}
                    countryCode={countryCode}
                    onCountryCodeChange={setCountryCode}
                    autoComplete="tel-national"
                    placeholder={labels.phonePlaceholder}
                  />
                </FormField>
                <FormField {...field("password")}>
                  <PasswordInput
                    {...control("password")}
                    labels={labels}
                    autoComplete="new-password"
                    placeholder={labels.passwordPlaceholder}
                  />
                </FormField>
                <FormField {...field("confirmPassword")}>
                  <PasswordInput
                    {...control("confirmPassword")}
                    labels={labels}
                    autoComplete="new-password"
                    placeholder={labels.confirmPlaceholder}
                  />
                </FormField>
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
                  loading={phase === "register"}
                  loadingLabel={labels.busy}
                >
                  {labels.create}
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
            </fieldset>
          </form>
        )}
      </AuthCardShell>
      <dialog
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="otp-title"
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[520px] overflow-y-auto overscroll-contain rounded-[20px] border-0 bg-white p-0 text-[#191c1d] shadow-[0_2px_7.5px_rgba(0,0,0,0.05)] backdrop:bg-black/75 sm:rounded-[16px] sm:border-[0.5px] sm:border-solid sm:border-[#d9d9d9] sm:px-8 sm:py-7"
        onClose={() => {
          if (closingForSuccessRef.current) {
            closingForSuccessRef.current = false;
            return;
          }
          if (phase === "verification") {
            setPhase("editing");
            emailInput.current?.focus();
          }
        }}
      >
        {phase === "verification" && (
          <OtpVerificationPanel
            labels={labels}
            surface="light"
            showBrandMark
            onVerifyCode={async (code) => {
              const response = await verifyEmail({ code });
              setVerifiedUser(response.user);
              session?.setAuthenticatedUser(response.user);
            }}
            onResendCode={async () => {
              await resendVerificationOtp();
            }}
            onVerified={() => {
              closingForSuccessRef.current = true;
              dialog.current?.close();
              if (returnPath) {
                router.replace(returnPath);
                return;
              }
              setPhase("success");
            }}
          />
        )}
        <Button
          variant="ghost"
          size="icon"
          className="absolute end-3 top-3 z-10 size-9 text-[#868b89] hover:bg-black/5 hover:text-[#191c1d]"
          aria-label={labels.close}
          onClick={() => dialog.current?.close()}
        >
          <X className="size-5" aria-hidden="true" />
        </Button>
      </dialog>
    </>
  );
}
