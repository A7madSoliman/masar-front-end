"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { GoogleAuthButton, PasswordInput, PhoneInput } from "./controls";
import { OtpVerificationPanel } from "./otp";
import {
  type AuthLabels,
  passwordsMatch,
  simulateAccess,
  validEmail,
  validPassword,
  validPhone,
} from "./simulation";

const subscribe = () => () => {};
type Field = "email" | "phone" | "password" | "confirmPassword";
type Errors = Partial<Record<Field, string>>;
type Phase =
  "editing" | "register" | "google" | "failed" | "verification" | "success";

export function Signup({ labels }: { labels: AuthLabels }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [phase, setPhase] = useState<Phase>("editing");
  const [errors, setErrors] = useState<Errors>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = phase === "register" || phase === "google";
  const success = phase === "success";

  useLayoutEffect(() => {
    if (phase === "verification") dialog.current?.showModal();
  }, [phase]);

  useEffect(() => {
    if (success) heading.current?.focus();
  }, [success]);

  async function start(operation: "register" | "google", email?: string) {
    if (busy) return;
    setErrors({});
    setPhase(operation);
    const customer = await simulateAccess(operation, email);
    if (!customer) {
      setPhase("failed");
    } else if (operation === "google") {
      setPhase("success");
    } else {
      setPhase("verification");
    }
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
    const country = controls.namedItem("phone-country") as HTMLSelectElement;
    const phone = input("phone").value.trim();
    if (!validPhone(phone) || !validPhone(country.value + phone)) {
      issues.phone = labels.badPhone;
    }
    if (!validPassword(password)) issues.password = labels.badPassword;
    if (!passwordsMatch(password, input("confirmPassword").value)) {
      issues.confirmPassword = labels.mismatch;
    }
    const [first] = Object.keys(issues) as Field[];
    if (first) {
      setPhase("editing");
      setErrors(issues);
      input(first).focus();
      return;
    }
    void start("register", email);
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
        footer={
          success ? undefined : (
            <AuthCardPrompt>
              {labels.existing}{" "}
              <Link
                href="/login"
                className="font-bold text-brand-secondary hover:underline"
              >
                {labels.loginLink}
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
            className="w-full sm:pt-4"
          >
            <fieldset
              disabled={!hydrated || busy}
              className="flex min-w-0 w-full flex-col items-center gap-4 sm:gap-5"
            >
              <div className="w-full space-y-2.5 sm:space-y-3">
                <FormField {...field("email")}>
                  <Input
                    {...control("email")}
                    ref={emailInput}
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    placeholder={labels.emailPlaceholder}
                  />
                </FormField>
                <FormField {...field("phone")}>
                  <PhoneInput
                    {...control("phone")}
                    labels={labels}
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
              {phase === "failed" && (
                <Alert variant="danger" surface="light">
                  {labels.failed}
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
                <GoogleAuthButton
                  labels={labels}
                  surface="light"
                  busy={busy}
                  className="h-10 min-h-10 whitespace-nowrap text-sm font-medium sm:h-[42px] sm:min-h-[42px] sm:text-[15px]"
                  onClick={() => void start("google")}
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
            onVerified={() => {
              dialog.current?.close();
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
