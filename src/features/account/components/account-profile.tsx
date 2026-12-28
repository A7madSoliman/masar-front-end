"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  Info,
  KeyRound,
  LogOut,
  Mail,
  RotateCcw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PasswordInput, type AuthLabels } from "@/features/auth";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { clearBookingHandoff } from "@/features/booking";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { changeAccountPassword } from "@/lib/api/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  isUnauthorizedApiError,
  mapPasswordApiError,
  mapProfileApiError,
} from "../model/account-api-adapter";
import {
  MAX_PASSWORD_LENGTH,
  MAX_PROFILE_NAME_LENGTH,
  MAX_PROFILE_PHONE_LENGTH,
  PASSWORD_CHANGE_FIELD_ORDER,
  PROFILE_FIELD_ORDER,
  validatePasswordChange,
  validateProfileUpdate,
  type PasswordChangeError,
  type PasswordChangeField,
  type PersonalProfile,
  type PersonalSignInMethodId,
  type ProfileField,
  type ProfileValidationError,
} from "../model/profile";
import { useAccountProfile } from "./account-profile-context";

type AccountLabels = AppMessages["account"];
type ProfileLabels = AccountLabels["profile"];
type ProfileCardLabels = ProfileLabels["profileCard"];
type PasswordLabels = ProfileLabels["password"];
export type AccountProfilePasswordLabels = Pick<AuthLabels, "show" | "hide"> & {
  errors?: Pick<AuthLabels["errors"], "signOutFailed">;
};
export type AccountProfileLabels = Pick<AccountLabels, "profile">;

export type AccountProfileData =
  { status: "loading" } | { status: "error" } | { status: "ready" };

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
    case "fullNameTooLong":
      return copy.fullNameTooLong;
    case "phoneTooLong":
      return copy.phoneTooLong;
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
    case "currentTooLong":
      return copy.currentTooLong;
    case "newRequired":
      return copy.newRequired;
    case "newTooShort":
      return copy.newTooShort;
    case "newTooLong":
      return copy.newTooLong;
    case "newSameAsCurrent":
      return copy.newSameAsCurrent;
    case "confirmMismatch":
      return copy.confirmMismatch;
    default:
      return undefined;
  }
}

function ProfileInformationCard({
  profile,
  labels,
}: {
  profile: PersonalProfile;
  labels: ProfileLabels;
}) {
  const { saveProfile } = useAccountProfile();
  const copy = labels.profileCard;
  const headingId = useId();
  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ProfileField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fullNameError = fieldErrors.fullName;
  const phoneError = fieldErrors.phone;
  const fullNameA11y = getFieldA11yProps(nameId, { error: fullNameError });
  const phoneA11y = getFieldA11yProps(phoneId, {
    hint: copy.phoneOptionalHint,
    error: phoneError,
  });

  function clearFieldError(field: ProfileField) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    if (formError) setFormError(null);
    if (saved) setSaved(false);
  }

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const validationErrors = validateProfileUpdate({ fullName, phone });
    const firstInvalid = PROFILE_FIELD_ORDER.find(
      (field) => validationErrors[field],
    );

    if (firstInvalid) {
      setSaved(false);
      setFormError(null);
      setFieldErrors({
        fullName: profileErrorText(validationErrors.fullName, copy.errors),
        phone: profileErrorText(validationErrors.phone, copy.errors),
      });
      if (firstInvalid === "fullName") {
        nameRef.current?.focus();
      } else {
        phoneRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSaved(false);
    setSaving(true);

    try {
      const updated = await saveProfile({ fullName, phone });
      if (!isMountedRef.current) {
        return;
      }
      setFullName(updated.fullName);
      setPhone(updated.phone ?? "");
      setSaved(true);
    } catch (error) {
      if (!isMountedRef.current || isUnauthorizedApiError(error)) {
        return;
      }
      const mapped = mapProfileApiError(error, copy.errors);
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      if (mapped.fieldErrors.fullName) {
        nameRef.current?.focus();
      } else if (mapped.fieldErrors.phone) {
        phoneRef.current?.focus();
      }
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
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
        onSubmit={(event) => void submitProfile(event)}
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
              maxLength={MAX_PROFILE_NAME_LENGTH}
              required
              aria-required="true"
              autoComplete="name"
              enterKeyHint="next"
              disabled={saving}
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
            hint={copy.phoneOptionalHint}
            error={phoneError}
            surface="light"
          >
            <Input
              ref={phoneRef}
              {...phoneA11y}
              data-profile-phone
              type="tel"
              maxLength={MAX_PROFILE_PHONE_LENGTH}
              dir="ltr"
              autoComplete="tel"
              inputMode="tel"
              enterKeyHint="done"
              disabled={saving}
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
                {profile.emailVerified ? (
                  <Badge
                    variant="success"
                    surface="light"
                    icon={<BadgeCheck className="size-3.5" />}
                    data-profile-email-verified
                  >
                    {copy.verified}
                  </Badge>
                ) : (
                  <Badge
                    variant="info"
                    surface="light"
                    data-profile-email-unverified
                  >
                    {copy.unverified}
                  </Badge>
                )}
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

        {formError ? (
          <Alert variant="danger" surface="light" data-profile-form-error>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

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
            loading={saving}
            loadingLabel={copy.saving}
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
  profile,
  labels,
  passwordLabels,
}: {
  profile: PersonalProfile;
  labels: ProfileLabels;
  passwordLabels: AccountProfilePasswordLabels;
}) {
  const router = useRouter();
  const session = useOptionalAuthSession();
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
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<PasswordChangeField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const isMountedRef = useRef(true);
  const sessionRef = useRef(session);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const currentError = fieldErrors.currentPassword;
  const newError = fieldErrors.newPassword;
  const confirmError = fieldErrors.confirmPassword;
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
      icon: typeof KeyRound;
    }
  > = {
    "email-password": {
      title: copy.methods.emailPassword,
      description: copy.methods.emailPasswordDescription,
      icon: KeyRound,
    },
    google: {
      title: copy.methods.google,
      description: copy.methods.googleDescription,
      icon: Fingerprint,
    },
  };

  function clearPasswordError(field: PasswordChangeField) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    if (formError) setFormError(null);
    if (saved) setSaved(false);
  }

  async function submitPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const validationErrors = validatePasswordChange({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    const firstInvalid = PASSWORD_CHANGE_FIELD_ORDER.find(
      (field) => validationErrors[field],
    );

    if (firstInvalid) {
      setSaved(false);
      setFormError(null);
      setFieldErrors({
        currentPassword: passwordErrorText(
          validationErrors.currentPassword,
          passwordCopy.errors,
        ),
        newPassword: passwordErrorText(
          validationErrors.newPassword,
          passwordCopy.errors,
        ),
        confirmPassword: passwordErrorText(
          validationErrors.confirmPassword,
          passwordCopy.errors,
        ),
      });
      if (firstInvalid === "currentPassword") {
        currentRef.current?.focus();
      } else if (firstInvalid === "newPassword") {
        newRef.current?.focus();
      } else {
        confirmRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSaved(false);
    setSubmitting(true);

    const expectedUserId = profile.id;
    try {
      await changeAccountPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!isMountedRef.current) {
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaved(true);
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }
      if (isUnauthorizedApiError(error)) {
        const latestSession = sessionRef.current;
        if (latestSession) {
          if (latestSession.status !== "authenticated") {
            return;
          }
          if (latestSession.user?.id !== expectedUserId) {
            return;
          }
          if (latestSession.clearSessionIfMatches) {
            if (!latestSession.clearSessionIfMatches(expectedUserId)) {
              return;
            }
          } else {
            latestSession.setAuthenticatedUser(null);
          }
        }
        router.replace("/login");
        return;
      }
      const mapped = mapPasswordApiError(error, passwordCopy.errors);
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      if (mapped.fieldErrors.currentPassword) {
        currentRef.current?.focus();
      } else if (mapped.fieldErrors.newPassword) {
        newRef.current?.focus();
      } else if (mapped.fieldErrors.confirmPassword) {
        confirmRef.current?.focus();
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  async function signOut() {
    const ok = await session?.signOut();
    if (ok === false) {
      return;
    }
    clearBookingHandoff();
    router.replace("/login");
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
              {copy.methodsNote}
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
                  data-profile-method-linked={String(method.linked)}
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
                      <Badge
                        variant={method.linked ? "success" : "info"}
                        surface="light"
                      >
                        {method.linked
                          ? copy.methods.connected
                          : copy.methods.notConnected}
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

          {!profile.hasPassword ? (
            <div
              data-profile-password-oauth-only
              className="space-y-3 rounded-[12px] border border-border/80 bg-surface-field/70 p-4"
            >
              <div className="flex items-start gap-2.5">
                <Info
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-brand-link"
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground-strong">
                    {passwordCopy.oauthOnlyTitle}
                  </p>
                  <p className="text-xs leading-relaxed text-foreground-muted">
                    {passwordCopy.oauthOnlyDescription}
                  </p>
                </div>
              </div>
              <Link
                href="/forgot-password"
                data-profile-oauth-set-password
                className={cn(
                  buttonVariants({
                    variant: "outline",
                    size: "md",
                    shape: "pill",
                  }),
                  "min-h-11 w-full justify-center px-4 text-sm sm:w-auto",
                )}
              >
                <Mail aria-hidden="true" className="size-4" />
                <span>{passwordCopy.oauthOnlyAction}</span>
              </Link>
            </div>
          ) : (
            <form
              method="dialog"
              noValidate
              aria-labelledby={passwordHeadingId}
              onSubmit={(event) => void submitPasswordChange(event)}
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
                  maxLength={MAX_PASSWORD_LENGTH}
                  required
                  aria-required="true"
                  autoComplete="current-password"
                  enterKeyHint="next"
                  disabled={submitting}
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
                  maxLength={MAX_PASSWORD_LENGTH}
                  required
                  aria-required="true"
                  autoComplete="new-password"
                  enterKeyHint="next"
                  disabled={submitting}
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
                  maxLength={MAX_PASSWORD_LENGTH}
                  required
                  aria-required="true"
                  autoComplete="new-password"
                  enterKeyHint="done"
                  disabled={submitting}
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

              {formError ? (
                <Alert
                  variant="danger"
                  surface="light"
                  data-profile-password-error
                >
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}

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
                loading={submitting}
                loadingLabel={passwordCopy.saving}
                data-profile-password-submit
                className="min-h-12 w-full px-4 text-sm sm:w-auto"
              >
                <KeyRound aria-hidden="true" className="size-4" />
                <span>{passwordCopy.submit}</span>
              </Button>
            </form>
          )}
        </section>

        <div className="flex flex-col gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:flex-wrap">
          {session?.signOutError ? (
            <Alert variant="danger" surface="light" className="w-full">
              {passwordLabels.errors?.signOutFailed ??
                "Could not sign out. Please try again."}
            </Alert>
          ) : null}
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
            onClick={() => void signOut()}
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

function ProfileError({
  labels,
  onRetry,
}: {
  labels: ProfileLabels;
  onRetry?: () => void;
}) {
  return (
    <div data-account-profile-screen className="space-y-5">
      <ProfileHeader labels={labels} />
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="space-y-4 p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              data-account-profile-retry
              onClick={onRetry}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>{labels.retry}</span>
            </Button>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

/**
 * Personal profile and account security view backed by
 * `GET/PATCH /api/v1/account/profile` and `POST /api/v1/account/change-password`.
 */
export function AccountProfile({
  labels,
  passwordLabels,
  data,
}: AccountProfileProps) {
  const { profile, status, refreshProfile } = useAccountProfile();
  const effectiveStatus = data?.status ?? status;

  if (effectiveStatus === "loading") {
    return <ProfileLoading labels={labels.profile} />;
  }

  if (effectiveStatus === "error" || !profile) {
    return (
      <ProfileError
        labels={labels.profile}
        onRetry={data === undefined ? () => void refreshProfile() : undefined}
      />
    );
  }

  return (
    <div data-account-profile className="space-y-5">
      <ProfileHeader labels={labels.profile} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <ProfileInformationCard
          key={profile.id}
          profile={profile}
          labels={labels.profile}
        />
        <AccountSecurityCard
          profile={profile}
          labels={labels.profile}
          passwordLabels={passwordLabels}
        />
      </div>
    </div>
  );
}
