"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BadgeCheck, CheckCircle2, ShieldCheck, UserRound } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  isUnauthorizedApiError,
  mapProfileApiError,
} from "../model/account-api-adapter";
import {
  MAX_PROFILE_NAME_LENGTH,
  MAX_PROFILE_PHONE_LENGTH,
  PROFILE_FIELD_ORDER,
  validateProfileUpdate,
  type PersonalProfile,
  type ProfileField,
  type ProfileValidationError,
} from "../model/profile";
import { useAccountProfile } from "./account-profile-context";

type AccountLabels = AppMessages["account"];
type ProfileLabels = AccountLabels["profile"];
type ProfileCardLabels = ProfileLabels["profileCard"];

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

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

export function ProfileInformationCard({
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
