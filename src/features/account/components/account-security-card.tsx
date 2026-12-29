"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  Fingerprint,
  Info,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { PasswordInput } from "@/features/auth";
import { clearBookingHandoff } from "@/features/booking";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { changeAccountPassword } from "@/lib/api/account";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import { useAccountSessionGuard } from "../hooks/use-account-session-guard";
import {
  isUnauthorizedApiError,
  mapPasswordApiError,
} from "../model/account-api-adapter";
import {
  MAX_PASSWORD_LENGTH,
  PASSWORD_CHANGE_FIELD_ORDER,
  validatePasswordChange,
  type PasswordChangeError,
  type PasswordChangeField,
  type PersonalProfile,
  type PersonalSignInMethodId,
} from "../model/profile";
import type { AccountProfilePasswordLabels } from "./account-profile";

type AccountLabels = AppMessages["account"];
type ProfileLabels = AccountLabels["profile"];
type PasswordLabels = ProfileLabels["password"];

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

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

export function AccountSecurityCard({
  profile,
  labels,
  passwordLabels,
}: {
  profile: PersonalProfile;
  labels: ProfileLabels;
  passwordLabels: AccountProfilePasswordLabels;
}) {
  const router = useRouter();
  const { session, isMountedRef, handleUnauthorized } =
    useAccountSessionGuard();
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

  const currentError = fieldErrors.currentPassword;
  const newError = fieldErrors.newPassword;
  const confirmError = fieldErrors.confirmPassword;
  const visibleNewPasswordHint = newError
    ? undefined
    : passwordCopy.newPasswordHint;
  const currentA11y = getFieldA11yProps(currentId, { error: currentError });
  const newA11y = getFieldA11yProps(newId, {
    hint: visibleNewPasswordHint,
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
        handleUnauthorized(expectedUserId);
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
                hint={visibleNewPasswordHint}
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
