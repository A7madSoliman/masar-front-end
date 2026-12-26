"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  Info,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PasswordInput, type AuthLabels } from "@/features/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/lib/i18n/navigation";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import { clearBookingHandoff } from "@/features/booking";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import {
  PASSWORD_CHANGE_FIELD_ORDER,
  PROFILE_FIELD_ORDER,
  validatePasswordChange,
  validateProfileUpdate,
  type PasswordChangeError,
  type PasswordChangeErrors,
  type PasswordChangeField,
  type PersonalSignInMethodId,
  type ProfileField,
  type ProfileValidationError,
  type ProfileValidationErrors,
} from "../model/profile";
import { useAccountProfile } from "./account-profile-context";

type AccountLabels = AppMessages["account"];
type ProfileLabels = AccountLabels["profile"];
type ProfileCardLabels = ProfileLabels["profileCard"];
type PasswordLabels = ProfileLabels["password"];
export type AccountProfilePasswordLabels = Pick<AuthLabels, "show" | "hide">;
export type AccountProfileLabels = Pick<AccountLabels, "profile">;

export type AccountProfileData =
  { status: "loading" } | { status: "error" } | { status: "ready" };

export const DEFAULT_ACCOUNT_PROFILE_DATA: AccountProfileData = {
  status: "ready",
};

export interface AccountProfileProps {
  labels: AccountProfileLabels;
  passwordLabels: AccountProfilePasswordLabels;
  data?: AccountProfileData;
}

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function ProfileHeader({ labels }: { labels: ProfileLabels }) {
  return (
    <header data-account-profile-header className="space-y-2">
      <p className="text-xs font-semibold tracking-[0.14em] text-brand-link uppercase">
        {labels.eyebrow}
      </p>
      <h1 className="masar-heading-md text-foreground-strong">
        {labels.title}
      </h1>
      <p className="max-w-2xl text-sm text-foreground-muted">
        {labels.description}
      </p>
      <p
        data-account-preview-note
        className="inline-flex max-w-2xl items-start gap-2 rounded-[10px] border border-border/70 bg-surface-light/80 px-3 py-2 text-xs leading-relaxed text-foreground-muted"
      >
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0 text-brand-link"
        />
        <span>{labels.simulationNote}</span>
      </p>
    </header>
  );
}

function profileErrorText(
  error: ProfileValidationError | undefined,
  copy: ProfileCardLabels["errors"],
): string | undefined {
  switch (error) {
    case "fullNameRequired":
      return copy.fullNameRequired;
    case "fullNameTooShort":
      return copy.fullNameTooShort;
    case "phoneRequired":
      return copy.phoneRequired;
    case "phoneInvalid":
      return copy.phoneInvalid;
    default:
      return undefined;
  }
}

function passwordErrorText(
  error: PasswordChangeError | undefined,
  copy: PasswordLabels["errors"],
): string | undefined {
  switch (error) {
    case "currentRequired":
      return copy.currentRequired;
    case "newRequired":
      return copy.newRequired;
    case "newTooShort":
      return copy.newTooShort;
    case "newSameAsCurrent":
      return copy.newSameAsCurrent;
    case "confirmMismatch":
      return copy.confirmMismatch;
    default:
      return undefined;
  }
}

function ProfileInformationCard({ labels }: { labels: ProfileLabels }) {
  const { profile, updateProfile } = useAccountProfile();
  const copy = labels.profileCard;
  const headingId = useId();
  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [errors, setErrors] = useState<ProfileValidationErrors>({});
  const [saved, setSaved] = useState(false);

  const fullNameError = profileErrorText(errors.fullName, copy.errors);
  const phoneError = profileErrorText(errors.phone, copy.errors);
  const fullNameA11y = getFieldA11yProps(nameId, { error: fullNameError });
  const phoneA11y = getFieldA11yProps(phoneId, { error: phoneError });

  function clearFieldError(field: ProfileField) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (saved) setSaved(false);
  }

  function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateProfileUpdate({ fullName, phone });
    const firstInvalid = PROFILE_FIELD_ORDER.find((field) => nextErrors[field]);

    if (firstInvalid) {
      setSaved(false);
      setErrors(nextErrors);
      if (firstInvalid === "fullName") {
        nameRef.current?.focus();
      } else {
        phoneRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setFullName(fullName.trim());
    setPhone(phone.trim());
    updateProfile({ fullName, phone });
    setSaved(true);
  }

  return (
    <Card
      surface="light"
      padding="none"
      data-profile-card="information"
      className={CARD_CLASS_NAME}
    >
      <div className="border-b border-border/70 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-link"
          >
            <UserRound className="size-5" />
          </span>
          <div className="min-w-0">
            <h2
              id={headingId}
              className="masar-heading-sm text-foreground-strong"
            >
              {copy.title}
            </h2>
            <p className="mt-0.5 text-sm text-foreground-muted">
              {copy.description}
            </p>
          </div>
        </div>
      </div>

      <form
        method="dialog"
        noValidate
        aria-labelledby={headingId}
        onSubmit={submitProfile}
        className="space-y-4 p-4 sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id={nameId}
            label={copy.fullName}
            error={fullNameError}
            required
            surface="light"
          >
            <Input
              ref={nameRef}
              {...fullNameA11y}
              data-profile-full-name
              type="text"
              required
              aria-required="true"
              autoComplete="name"
              enterKeyHint="next"
              value={fullName}
              error={Boolean(fullNameError)}
              onChange={(event) => {
                setFullName(event.target.value);
                clearFieldError("fullName");
              }}
              surface="light"
              shape="pill"
              className="h-12 min-h-12 px-4 py-2 text-base"
            />
          </FormField>

          <FormField
            id={phoneId}
            label={copy.phone}
            error={phoneError}
            required
            surface="light"
          >
            <Input
              ref={phoneRef}
              {...phoneA11y}
              data-profile-phone
              type="tel"
              dir="ltr"
              required
              aria-required="true"
              autoComplete="tel"
              inputMode="tel"
              enterKeyHint="done"
              value={phone}
              error={Boolean(phoneError)}
              onChange={(event) => {
                setPhone(event.target.value);
                clearFieldError("phone");
              }}
              surface="light"
              shape="pill"
              className="h-12 min-h-12 px-4 py-2 text-base"
            />
          </FormField>

          <FormField
            id={emailId}
            label={
              <span className="inline-flex flex-wrap items-center gap-2">
                <span>{copy.email}</span>
                <Badge
                  variant="success"
                  surface="light"
                  icon={<BadgeCheck className="size-3.5" />}
                  data-profile-email-verified
                >
                  {copy.verified}
                </Badge>
              </span>
            }
            surface="light"
            className="sm:col-span-2"
          >
            <Input
              id={emailId}
              data-profile-email
              type="email"
              dir="ltr"
              readOnly
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={profile.email}
              surface="light"
              shape="pill"
              className="h-12 min-h-12 cursor-default bg-surface-field/70 px-4 py-2 text-base"
            />
          </FormField>

          <div
            data-profile-single-identity-note
            className="flex items-start gap-2.5 rounded-[10px] border border-border/80 bg-surface-field/70 p-3 text-xs leading-relaxed text-foreground-muted sm:col-span-2"
          >
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-brand-link"
            />
            <p>{copy.singleIdentityNotice}</p>
          </div>
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-profile-save-status
          className={saved ? undefined : "m-0"}
        >
          {saved ? (
            <Alert variant="success" surface="light" role="presentation">
              <AlertDescription>{copy.saved}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            shape="pill"
            data-profile-save
            className="min-h-12 w-full px-5 sm:w-auto"
          >
            <CheckCircle2 aria-hidden="true" className="size-4" />
            <span>{copy.save}</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AccountSecurityCard({
  labels,
  passwordLabels,
}: {
  labels: ProfileLabels;
  passwordLabels: AccountProfilePasswordLabels;
}) {
  const { profile } = useAccountProfile();
  const router = useRouter();
  const copy = labels.securityCard;
  const passwordCopy = labels.password;
  const headingId = useId();
  const methodsHeadingId = useId();
  const passwordHeadingId = useId();
  const currentId = useId();
  const newId = useId();
  const confirmId = useId();
  const currentRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<PasswordChangeErrors>({});
  const [saved, setSaved] = useState(false);

  const currentError = passwordErrorText(
    errors.currentPassword,
    passwordCopy.errors,
  );
  const newError = passwordErrorText(errors.newPassword, passwordCopy.errors);
  const confirmError = passwordErrorText(
    errors.confirmPassword,
    passwordCopy.errors,
  );
  const currentA11y = getFieldA11yProps(currentId, { error: currentError });
  const newA11y = getFieldA11yProps(newId, {
    hint: passwordCopy.newPasswordHint,
    error: newError,
  });
  const confirmA11y = getFieldA11yProps(confirmId, { error: confirmError });

  const methodCopy: Record<
    PersonalSignInMethodId,
    {
      title: string;
      description: string;
      status: string;
      icon: typeof KeyRound;
      badgeVariant: "success" | "info";
    }
  > = {
    "email-password": {
      title: copy.methods.emailPassword,
      description: copy.methods.emailPasswordDescription,
      status: copy.methods.emailPasswordStatus,
      icon: KeyRound,
      badgeVariant: "success",
    },
    google: {
      title: copy.methods.google,
      description: copy.methods.googleDescription,
      status: copy.methods.googleStatus,
      icon: Fingerprint,
      badgeVariant: "info",
    },
  };

  function clearPasswordError(field: PasswordChangeField) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (saved) setSaved(false);
  }

  function submitPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validatePasswordChange({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    const firstInvalid = PASSWORD_CHANGE_FIELD_ORDER.find(
      (field) => nextErrors[field],
    );

    if (firstInvalid) {
      setSaved(false);
      setErrors(nextErrors);
      if (firstInvalid === "currentPassword") {
        currentRef.current?.focus();
      } else if (firstInvalid === "newPassword") {
        newRef.current?.focus();
      } else {
        confirmRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setSaved(true);
  }

  const session = useOptionalAuthSession();

  function signOut() {
    void session?.signOut();
    clearBookingHandoff();
    router.push("/login");
  }

  return (
    <Card
      surface="light"
      padding="none"
      data-profile-card="security"
      className={CARD_CLASS_NAME}
    >
      <div className="border-b border-border/70 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-link"
          >
            <ShieldCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <h2
              id={headingId}
              className="masar-heading-sm text-foreground-strong"
            >
              {copy.title}
            </h2>
            <p className="mt-0.5 text-sm text-foreground-muted">
              {copy.description}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <section aria-labelledby={methodsHeadingId} className="space-y-3">
          <div>
            <h3
              id={methodsHeadingId}
              className="text-sm font-semibold text-foreground-strong"
            >
              {copy.methodsTitle}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
              {copy.methodsPreviewNote}
            </p>
          </div>

          <ul className="space-y-2.5">
            {profile.signInMethods.map((method) => {
              const item = methodCopy[method.id];
              const Icon = item.icon;
              return (
                <li
                  key={method.id}
                  data-profile-method={method.id}
                  className="flex items-start gap-3 rounded-[12px] border border-border/80 bg-surface-light p-3.5"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-link"
                  >
                    <Icon className="size-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground-strong">
                        {item.title}
                      </p>
                      <Badge variant={item.badgeVariant} surface="light">
                        {method.status === "preview"
                          ? copy.methods.googleStatus
                          : item.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby={passwordHeadingId}
          className="space-y-3 border-t border-border/70 pt-4"
        >
          <div>
            <h3
              id={passwordHeadingId}
              className="text-sm font-semibold text-foreground-strong"
            >
              {passwordCopy.title}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
              {passwordCopy.description}
            </p>
          </div>

          <form
            method="dialog"
            noValidate
            aria-labelledby={passwordHeadingId}
            onSubmit={submitPasswordChange}
            className="space-y-3.5"
          >
            <FormField
              id={currentId}
              label={passwordCopy.currentPassword}
              error={currentError}
              required
              surface="light"
            >
              <PasswordInput
                ref={currentRef}
                {...currentA11y}
                data-profile-current-password
                labels={passwordLabels}
                required
                aria-required="true"
                autoComplete="current-password"
                enterKeyHint="next"
                placeholder={passwordCopy.currentPlaceholder}
                value={currentPassword}
                error={Boolean(currentError)}
                onChange={(event) => {
                  setCurrentPassword(event.target.value);
                  clearPasswordError("currentPassword");
                }}
                surface="light"
                className="h-12 min-h-12 py-2 text-base"
              />
            </FormField>

            <FormField
              id={newId}
              label={passwordCopy.newPassword}
              hint={passwordCopy.newPasswordHint}
              error={newError}
              required
              surface="light"
            >
              <PasswordInput
                ref={newRef}
                {...newA11y}
                data-profile-new-password
                labels={passwordLabels}
                required
                aria-required="true"
                autoComplete="new-password"
                enterKeyHint="next"
                placeholder={passwordCopy.newPlaceholder}
                value={newPassword}
                error={Boolean(newError)}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  clearPasswordError("newPassword");
                }}
                surface="light"
                className="h-12 min-h-12 py-2 text-base"
              />
            </FormField>

            <FormField
              id={confirmId}
              label={passwordCopy.confirmPassword}
              error={confirmError}
              required
              surface="light"
            >
              <PasswordInput
                ref={confirmRef}
                {...confirmA11y}
                data-profile-confirm-password
                labels={passwordLabels}
                required
                aria-required="true"
                autoComplete="new-password"
                enterKeyHint="done"
                placeholder={passwordCopy.confirmPlaceholder}
                value={confirmPassword}
                error={Boolean(confirmError)}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearPasswordError("confirmPassword");
                }}
                surface="light"
                className="h-12 min-h-12 py-2 text-base"
              />
            </FormField>

            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              data-profile-password-status
              className={saved ? undefined : "m-0"}
            >
              {saved ? (
                <Alert variant="success" surface="light" role="presentation">
                  <AlertDescription>{passwordCopy.saved}</AlertDescription>
                </Alert>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="outline"
              size="md"
              shape="pill"
              data-profile-password-submit
              className="min-h-12 w-full px-4 text-sm sm:w-auto"
            >
              <KeyRound aria-hidden="true" className="size-4" />
              <span>{passwordCopy.submit}</span>
            </Button>
          </form>
        </section>

        <div className="flex flex-col gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:flex-wrap">
          <Link
            href="/forgot-password"
            data-profile-reset-link
            className={cn(
              buttonVariants({ variant: "outline", size: "md", shape: "pill" }),
              "min-h-12 w-full justify-center px-4 text-sm sm:w-auto",
            )}
          >
            <Mail aria-hidden="true" className="size-4" />
            <span>{labels.actions.resetPassword}</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="md"
            shape="pill"
            data-profile-sign-out
            onClick={signOut}
            className="min-h-12 w-full px-4 text-sm sm:w-auto"
          >
            <LogOut
              aria-hidden="true"
              className="size-4 shrink-0 rtl:-scale-x-100"
            />
            <span>{labels.actions.signOut}</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ProfileLoading({ labels }: { labels: ProfileLabels }) {
  return (
    <div data-account-profile-screen className="space-y-5">
      <ProfileHeader labels={labels} />
      <div aria-busy="true" className="space-y-5">
        <p role="status" className="sr-only">
          {labels.loading}
        </p>
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {Array.from({ length: 2 }, (_, index) => (
            <Card
              key={index}
              surface="light"
              padding="none"
              className={CARD_CLASS_NAME}
            >
              <div className="space-y-3 p-4 sm:p-5">
                <Skeleton className="size-11 rounded-full" />
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-12 w-full rounded-[var(--radius-pill)]" />
                <Skeleton className="h-12 w-full rounded-[var(--radius-pill)]" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileError({ labels }: { labels: ProfileLabels }) {
  return (
    <div data-account-profile-screen className="space-y-5">
      <ProfileHeader labels={labels} />
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
        </div>
      </Card>
    </div>
  );
}

/**
 * Personal profile and account security preview. Editable profile fields update
 * the in-memory account context; simulated password fields clear immediately
 * after validation. Nothing is sent, stored, serialized into URLs or logged.
 */
export function AccountProfile({
  labels,
  passwordLabels,
  data = DEFAULT_ACCOUNT_PROFILE_DATA,
}: AccountProfileProps) {
  if (data.status === "loading") {
    return <ProfileLoading labels={labels.profile} />;
  }

  if (data.status === "error") {
    return <ProfileError labels={labels.profile} />;
  }

  return (
    <div data-account-profile className="space-y-5">
      <ProfileHeader labels={labels.profile} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <ProfileInformationCard labels={labels.profile} />
        <AccountSecurityCard
          labels={labels.profile}
          passwordLabels={passwordLabels}
        />
      </div>
    </div>
  );
}
