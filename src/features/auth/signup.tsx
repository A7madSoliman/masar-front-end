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
import { BrandMark } from "@/components/layout/brand-mark";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Link } from "@/lib/i18n/navigation";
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
    return {
      id,
      label: labels[id],
      required: true,
      surface: "light" as const,
      error: errors[id],
      className: "[&>label]:text-base [&>label]:leading-8 sm:[&>label]:text-xl",
    };
  }

  function control(id: Field) {
    return {
      ...getFieldA11yProps(id, { error: errors[id] }),
      required: true,
      surface: "light" as const,
      shape: "pill" as const,
      error: Boolean(errors[id]),
      className: "sm:min-h-[54px]",
    };
  }

  return (
    <section className="surface-light mx-auto max-w-[700px] space-y-4 rounded-[var(--radius-md)] bg-surface-light px-4 py-6 text-center text-foreground sm:space-y-8 sm:rounded-[var(--radius-sm)] sm:border sm:border-border sm:px-6 sm:py-10">
      <BrandMark
        brand={labels.brand}
        className="min-h-10 sm:min-h-[78px] [&>span]:text-brand-link"
      />
      <header className="space-y-2">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl leading-9 font-medium text-foreground-strong sm:text-[32px] sm:leading-10 sm:font-bold"
        >
          {success ? labels.success : labels.title}
        </h1>
        <p className="text-foreground-muted sm:text-lg">
          {success ? labels.successBody : labels.description}
        </p>
      </header>
      {success ? (
        <div className="flex flex-col items-center gap-4">
          <Link
            href="/booking"
            className={buttonVariants({
              variant: "secondary",
              size: "lg",
              className: "w-full",
            })}
          >
            {labels.booking}
          </Link>
          <Link href="/" className="font-semibold text-brand-link underline">
            {labels.home}
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-foreground-muted">{labels.notice}</p>
          <form method="dialog" noValidate onSubmit={submit}>
            <fieldset
              disabled={!hydrated || busy}
              className="min-w-0 space-y-4 sm:space-y-8"
            >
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
              {phase === "failed" && (
                <Alert variant="danger" surface="light">
                  {labels.failed}
                </Alert>
              )}
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="w-full text-lg"
                loading={phase === "register"}
                loadingLabel={labels.busy}
              >
                {labels.create}
              </Button>
              <div className="flex items-center gap-4 text-foreground-muted before:flex-1 before:border-t before:border-border after:flex-1 after:border-t after:border-border">
                {labels.or}
              </div>
              <GoogleAuthButton
                labels={labels}
                surface="light"
                busy={busy}
                onClick={() => void start("google")}
              />
            </fieldset>
          </form>
          <p>
            {labels.existing}{" "}
            <Link
              href="/login"
              className="font-semibold text-brand-link underline underline-offset-4"
            >
              {labels.login}
            </Link>
          </p>
          <dialog
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="otp-title"
            className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[700px] overflow-y-auto overscroll-contain rounded-[var(--radius-sm)] border border-border bg-surface-light px-4 py-10 text-foreground backdrop:bg-black/70 sm:px-6"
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
              className="absolute end-2 top-2"
              aria-label={labels.close}
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden="true" />
            </Button>
          </dialog>
        </>
      )}
    </section>
  );
}
