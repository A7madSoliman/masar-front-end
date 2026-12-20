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
import { cn } from "@/lib/utils";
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

const labelLayout =
  "[&>label]:inline-flex [&>label]:items-center [&>label]:font-normal [&>label]:text-base [&>label]:leading-8 [&>label]:text-black sm:[&>label]:font-medium sm:[&>label]:text-xl sm:[&>label]:leading-8 [&>label>span]:block [&>label>span]:[text-box-trim:trim-both] [&>label>span]:[text-box-edge:cap_alphabetic]";
const controlLayout =
  "h-10 min-h-0 rounded-[100px] border-transparent bg-[#f4f6fa] px-3.5 py-0 text-base leading-5 text-[#191c1d] placeholder:text-[#868b89] hover:border-transparent focus:border-transparent rtl:text-right sm:h-[54px]";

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
      surface: "light" as const,
      error: errors[id],
      className: cn("gap-4", labelLayout),
    };
  }

  function control(id: Field) {
    const passwordField = id === "password" || id === "confirmPassword";
    return {
      ...getFieldA11yProps(id, { error: errors[id] }),
      required: true,
      "aria-required": true as const,
      surface: "light" as const,
      shape: "pill" as const,
      error: Boolean(errors[id]),
      className: cn(
        controlLayout,
        passwordField && "pe-12",
        errors[id] && "border-danger-fg focus:border-danger-fg",
      ),
    };
  }

  return (
    <section className="mx-auto flex w-full max-w-[368px] flex-col items-center sm:max-w-[700px]">
      <div
        data-auth-card
        className="flex w-full flex-col items-center gap-2 rounded-[20px] bg-white px-4 py-6 text-center text-[#191c1d] sm:gap-8 sm:rounded-[16px] sm:border-[0.5px] sm:border-solid sm:border-[#d9d9d9] sm:px-6 sm:py-10 sm:shadow-[0_2px_7.5px_rgba(0,0,0,0.05)]"
      >
        {success ? (
          <div className="flex w-full flex-col items-center gap-4 sm:gap-6">
            <BrandMark variant="emblem" brand={labels.brand} />
            <header className="flex flex-col items-center gap-3 sm:gap-4">
              <h1
                ref={heading}
                tabIndex={-1}
                className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-2xl leading-9 font-medium text-black sm:text-[32px] sm:leading-10 sm:font-bold"
              >
                {labels.success}
              </h1>
              <p className="max-w-[308px] text-base leading-6 text-[#868b89] sm:max-w-[504px] sm:text-lg sm:leading-7">
                {labels.successBody}
              </p>
            </header>
            <div className="flex w-full flex-col items-center gap-3">
              <Link
                href="/booking"
                className={buttonVariants({
                  variant: "secondary",
                  size: "lg",
                  className:
                    "h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-medium text-white hover:text-white active:text-white",
                })}
              >
                {labels.booking}
              </Link>
              <Link
                href="/"
                className="text-base font-bold text-brand-secondary hover:underline"
              >
                {labels.home}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex w-full flex-col items-center gap-6 sm:gap-4">
              <header className="flex flex-col items-center gap-4 sm:gap-6">
                <BrandMark variant="emblem" brand={labels.brand} />
                <div className="flex flex-col items-center gap-5 sm:gap-6">
                  <h1
                    ref={heading}
                    tabIndex={-1}
                    className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-[clamp(21.5px,5.9vw,24px)] leading-[1.5] font-medium tracking-[-0.03em] text-black min-[400px]:text-[24px] sm:text-[32px] sm:leading-10 sm:font-bold sm:tracking-normal"
                  >
                    <span className="block">{labels.welcome}</span>{" "}
                    <span className="block">{labels.welcomeLead}</span>
                  </h1>
                  <p className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] max-w-[308px] text-base leading-6 text-[#868b89] sm:max-w-[504px] sm:text-lg sm:leading-7">
                    {labels.description}
                  </p>
                </div>
              </header>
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
                  <div className="flex w-full flex-col items-center gap-1.5 sm:gap-3">
                    <Button
                      type="submit"
                      variant="secondary"
                      size="lg"
                      className="h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-medium text-white hover:text-white active:text-white"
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
                      className="h-10 min-h-10 whitespace-nowrap text-sm font-medium sm:h-11 sm:min-h-11 sm:text-base"
                      onClick={() => void start("google")}
                    />
                  </div>
                </fieldset>
              </form>
            </div>
            <p className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-base leading-[25px] tracking-[0.005em] text-[#868b89]">
              {labels.existing}{" "}
              <Link
                href="/login"
                className="font-bold text-brand-secondary hover:underline"
              >
                {labels.login}
              </Link>
            </p>
          </>
        )}
      </div>
      <p className="mt-4 max-w-[540px] px-2 text-center text-xs leading-5 text-white/55 sm:text-sm">
        {labels.notice}
      </p>
      <dialog
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="otp-title"
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[700px] overflow-y-auto overscroll-contain rounded-[20px] border-0 bg-white p-0 text-[#191c1d] shadow-[0_2px_7.5px_rgba(0,0,0,0.05)] backdrop:bg-black/75 sm:rounded-[16px] sm:border-[0.5px] sm:border-solid sm:border-[#d9d9d9] sm:px-6 sm:py-10"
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
    </section>
  );
}
