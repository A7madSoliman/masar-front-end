import { useState } from "react";
import { Lock, LogIn, Plane } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Link } from "@/lib/i18n/navigation";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  combinePhoneValue,
  formatPhoneError,
  normalizePhoneDigits,
  splitInternationalPhone,
  validatePhoneNumber,
} from "@/lib/validation/phone";
import { cn } from "@/lib/utils";
import {
  applyLockedCustomerDetails,
  issues,
  resolveCustomerContactLocks,
  type Access,
  type Details,
} from "../model/identity";

type Labels = AppMessages["deferred"]["booking"]["journey"];

const LOCKED_INPUT_CLASS =
  "cursor-not-allowed border-border bg-surface-subtle/80 text-foreground-muted hover:border-border focus:border-border";

export function PassengerDetails({
  labels: l,
  details: d,
  access,
  update,
  onSwitchToSignIn,
  back,
  next,
}: {
  labels: Labels;
  details: Details;
  access?: Access;
  update: (details: Details) => void;
  onSwitchToSignIn: () => void;
  back: () => void;
  next: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const locks = resolveCustomerContactLocks(access);
  const effectiveDetails = applyLockedCustomerDetails(d, access);
  const [contactPhoneState, setContactPhoneState] = useState(() => {
    const parsed = splitInternationalPhone(effectiveDetails.phone);
    return {
      raw: effectiveDetails.phone,
      countryCode: parsed.countryCode,
      localNumber: parsed.localNumber,
    };
  });
  const [passengerPhoneState, setPassengerPhoneState] = useState(() => {
    const parsed = splitInternationalPhone(effectiveDetails.passengerPhone);
    return {
      raw: effectiveDetails.passengerPhone,
      countryCode: parsed.countryCode,
      localNumber: parsed.localNumber,
    };
  });

  function resolvePhoneState(key: "phone" | "passengerPhone"): {
    raw: string;
    countryCode: string;
    localNumber: string;
  } {
    const rawValue = effectiveDetails[key];
    const current = key === "phone" ? contactPhoneState : passengerPhoneState;
    if (current.raw === rawValue) {
      return current;
    }
    const parsed = splitInternationalPhone(rawValue, current.countryCode);
    return {
      raw: rawValue,
      countryCode: parsed.countryCode,
      localNumber: parsed.localNumber,
    };
  }

  const activeContactPhone = resolvePhoneState("phone");
  const activePassengerPhone = resolvePhoneState("passengerPhone");
  const errors = issues(effectiveDetails, {
    phone: activeContactPhone.countryCode,
    passengerPhone: activePassengerPhone.countryCode,
  });
  const isSignedInCustomer = access?.kind === "customer";

  function change(patch: Partial<Details>) {
    setChecked(false);
    update(
      applyLockedCustomerDetails({ ...effectiveDetails, ...patch }, access),
    );
  }

  function renderLabel(labelText: string, locked: boolean) {
    if (!locked) return labelText;
    return (
      <span className="inline-flex items-center gap-1.5">
        <span>{labelText}</span>
        <Lock
          aria-hidden="true"
          className="size-3.5 text-foreground-muted"
          data-field-lock-icon=""
        />
      </span>
    );
  }

  function renderPhoneField(
    key: "phone" | "passengerPhone",
    autoComplete: string,
  ) {
    const isLocked = key === "phone" && locks.phoneLocked;
    const current = key === "phone" ? activeContactPhone : activePassengerPhone;
    const setPhoneState =
      key === "phone" ? setContactPhoneState : setPassengerPhoneState;
    const activeCode = current.countryCode;
    const localValue = current.localNumber;

    const phoneResult = validatePhoneNumber(localValue, {
      countryCode: activeCode,
      required: true,
    });
    const error =
      checked && !phoneResult.ok
        ? formatPhoneError(phoneResult, {
            required: l.phoneRequired,
            invalid: l.badPhone,
            invalidForCountry: l.phoneInvalidForCountry,
          })
        : undefined;

    return (
      <div className="min-w-0 space-y-1.5">
        <FormField
          id={key}
          label={renderLabel(l[key], isLocked)}
          required
          error={error}
          className="min-w-0"
        >
          <PhoneInput
            {...getFieldA11yProps(key, { error })}
            required
            locked={isLocked}
            autoComplete={autoComplete}
            error={Boolean(error)}
            surface="dark"
            shape="rounded"
            countryCode={activeCode}
            onCountryCodeChange={(nextCode) => {
              if (isLocked) return;
              if (localValue.trim()) {
                const combined = combinePhoneValue(nextCode, localValue);
                setPhoneState({
                  raw: combined,
                  countryCode: nextCode,
                  localNumber: localValue,
                });
                change({ [key]: combined });
                return;
              }
              setPhoneState({
                raw: effectiveDetails[key],
                countryCode: nextCode,
                localNumber: localValue,
              });
            }}
            countryLabel={l.countryCode}
            placeholder={l.phonePlaceholder}
            value={localValue}
            onChange={(e) => {
              if (isLocked) return;
              const nextInput = e.target.value;
              const normalizedInput = normalizePhoneDigits(nextInput).trim();
              const hasInternationalPrefix =
                normalizedInput.startsWith("+") ||
                /^00\s*\d/.test(normalizedInput);
              const combined = combinePhoneValue(activeCode, nextInput);
              if (hasInternationalPrefix && combined.startsWith("+")) {
                const split = splitInternationalPhone(combined, activeCode);
                setPhoneState({
                  raw: combined,
                  countryCode: split.countryCode,
                  localNumber: split.localNumber,
                });
              } else {
                setPhoneState({
                  raw: combined,
                  countryCode: activeCode,
                  localNumber: nextInput,
                });
              }
              change({ [key]: combined });
            }}
          />
        </FormField>
        {key === "phone" && isSignedInCustomer && !isLocked ? (
          <p
            data-booking-phone-profile-hint
            className="masar-caption text-foreground-muted"
          >
            {l.phoneMissingProfileHint}
            <Link
              href="/account/profile"
              className="font-medium text-brand-primary underline underline-offset-4 hover:text-brand-secondary"
            >
              {l.contactProfileLink}
            </Link>
            .
          </p>
        ) : null}
      </div>
    );
  }

  function field(
    key: keyof typeof errors,
    type = "text",
    autoComplete = "off",
  ) {
    if (key === "phone" || key === "passengerPhone") {
      return renderPhoneField(key, autoComplete);
    }
    const issue = errors[key];
    const error = checked && issue ? l[issue] : undefined;
    const required = key !== "flight";
    const locked =
      (key === "email" && locks.emailLocked) ||
      (key === "name" && locks.nameLocked);
    const hint =
      key === "email" && locks.emailLocked ? l.emailLockedHint : undefined;
    const value =
      key === "email" && locks.emailLocked && locks.lockedEmail
        ? locks.lockedEmail
        : key === "name" && locks.nameLocked && locks.lockedName
          ? locks.lockedName
          : effectiveDetails[key];

    return (
      <FormField
        id={key}
        label={renderLabel(l[key], locked)}
        hint={hint}
        required={required}
        error={error}
        className="min-w-0"
      >
        <Input
          {...getFieldA11yProps(key, { hint, error })}
          required={required}
          type={type}
          dir={type === "text" ? "auto" : "ltr"}
          autoComplete={autoComplete}
          autoCapitalize={type === "email" ? "none" : undefined}
          autoCorrect={type === "email" ? "off" : undefined}
          spellCheck={type === "email" ? false : undefined}
          readOnly={locked || undefined}
          aria-readonly={locked ? "true" : undefined}
          data-locked={locked ? "true" : undefined}
          className={locked ? LOCKED_INPUT_CLASS : undefined}
          error={!!error}
          surface="dark"
          value={value}
          onChange={(e) => {
            if (locked) return;
            change({ [key]: e.target.value });
          }}
        />
      </FormField>
    );
  }

  return (
    <form
      method="dialog"
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        const invalid = Object.entries(errors).find(([, error]) => error);
        if (invalid) {
          e.currentTarget
            .querySelector<HTMLInputElement>("#" + invalid[0])
            ?.focus();
          return;
        }
        const normalizedContact = validatePhoneNumber(effectiveDetails.phone, {
          countryCode: activeContactPhone.countryCode,
          required: true,
        });
        const normalizedPassenger = effectiveDetails.other
          ? validatePhoneNumber(effectiveDetails.passengerPhone, {
              countryCode: activePassengerPhone.countryCode,
              required: true,
            })
          : null;
        if (
          normalizedContact.ok &&
          (normalizedContact.e164 !== effectiveDetails.phone ||
            (normalizedPassenger?.ok &&
              normalizedPassenger.e164 !== effectiveDetails.passengerPhone))
        ) {
          update(
            applyLockedCustomerDetails(
              {
                ...effectiveDetails,
                phone: normalizedContact.e164,
                ...(normalizedPassenger?.ok
                  ? { passengerPhone: normalizedPassenger.e164 }
                  : {}),
              },
              access,
            ),
          );
        }
        next();
      }}
    >
      <p className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-3 text-sm text-foreground-muted">
        {l.detailsNotice}
      </p>

      {access?.kind === "guest" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border-gold/70 bg-surface-elevated px-4 py-3 text-sm">
          <p className="text-foreground-muted">{l.guestCheckoutActive}</p>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="gap-1.5"
            onClick={onSwitchToSignIn}
          >
            <LogIn aria-hidden="true" className="size-4" />
            {l.switchToSignIn}
          </Button>
        </div>
      )}

      <div className="rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium text-foreground-strong">
            {l.riderSection}
          </legend>
          <div className="inline-flex w-full max-w-md rounded-[var(--radius-pill)] border border-border bg-surface p-1">
            {(["self", "other"] as const).map((key) => {
              const active = effectiveDetails.other === (key === "other");
              return (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  shape="pill"
                  variant={active ? "primary" : "ghost"}
                  aria-pressed={active}
                  className={cn(
                    "min-w-0 flex-1",
                    !active && "text-foreground-muted hover:text-foreground",
                  )}
                  onClick={() => change({ other: key === "other" })}
                >
                  {l[key]}
                </Button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <fieldset className="min-w-0 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
        <legend className="mb-3 text-sm font-semibold text-foreground-strong">
          {l.contact}
        </legend>
        {isSignedInCustomer ? (
          <div
            data-booking-contact-locked-note
            className="mb-4 flex items-start gap-2 rounded-[var(--radius-sm)] border border-border bg-surface/70 px-3 py-2.5 text-xs leading-relaxed text-foreground-muted"
          >
            <Lock
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0 text-brand-primary"
            />
            <p>
              {l.contactLockedNote}
              <Link
                href="/account/profile"
                className="font-medium text-brand-primary underline underline-offset-4 hover:text-brand-secondary"
              >
                {l.contactProfileLink}
              </Link>
              .
            </p>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("name", "text", "section-contact name")}
          {field("phone", "tel", "section-contact tel-national")}
          <div className="sm:col-span-2">
            {field("email", "email", "section-contact email")}
          </div>
        </div>
      </fieldset>

      {effectiveDetails.other && (
        <fieldset className="min-w-0 rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5">
          <legend className="mb-3 text-sm font-semibold text-foreground-strong">
            {l.details}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("passengerName", "text", "section-passenger name")}
            {field("passengerPhone", "tel", "section-passenger tel-national")}
          </div>
        </fieldset>
      )}

      <div className="space-y-4 rounded-[var(--radius-md)] border border-border-gold/70 bg-surface-elevated p-4">
        <div className="flex items-start gap-2">
          <Plane
            aria-hidden="true"
            className="mt-3 size-4 shrink-0 text-brand-primary"
          />
          <Checkbox
            id="airport"
            label={l.airport}
            checked={effectiveDetails.airport}
            onChange={(e) => change({ airport: e.target.checked })}
          />
        </div>
        {effectiveDetails.airport && (
          <div className="max-w-sm sm:ms-6">{field("flight")}</div>
        )}
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <Button variant="outline" type="button" onClick={back}>
          {l.back}
        </Button>
        <Button type="submit">{l.check}</Button>
      </div>
    </form>
  );
}
