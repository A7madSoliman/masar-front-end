"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { PhoneInput } from "@/components/ui/phone-input";
import {
  createInquiry,
  type InquiryTopicApi,
  type PublicInquiryApiDto,
} from "@/lib/api/inquiries";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { DEFAULT_PHONE_COUNTRY_CODE } from "@/lib/validation/phone";
import {
  isAbortError,
  mapInquiryApiError,
  type ContactApiErrorLabels,
} from "./contact-errors";
import {
  ContactSuccessCard,
  type ContactSuccessLabels,
} from "./contact-success-card";
import {
  validateContactFormInput,
  type ContactFieldErrors,
  type ContactValidationLabels,
} from "./contact-validation";
import styles from "./contact-page.module.css";

export interface ContactFormLabels {
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  countryCode: string;
  phoneLabel: string;
  phoneHint: string;
  phonePlaceholder: string;
  messageLabel: string;
  messagePlaceholder: string;
  submit: string;
  submitting: string;
  requiresJavaScript: string;
  validation: ContactValidationLabels;
  confirmation: ContactSuccessLabels;
  errors: ContactApiErrorLabels["errors"];
}

const subscribe = () => () => {};

/**
 * Client-side validated Contact inquiry form wired to `POST /api/v1/inquiries`.
 */
export function ContactInquiryForm({
  locale,
  topic,
  labels,
}: {
  locale: AppLocale;
  topic: InquiryTopicApi;
  labels: ContactFormLabels;
}) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState<string>(
    DEFAULT_PHONE_COUNTRY_CODE,
  );
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<ContactFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedInquiry, setSubmittedInquiry] =
    useState<PublicInquiryApiDto | null>(null);

  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const shouldFocusNameRef = useRef(false);
  const pendingFocusFieldRef = useRef<keyof ContactFieldErrors | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      inFlightRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!submittedInquiry && shouldFocusNameRef.current) {
      shouldFocusNameRef.current = false;
      nameRef.current?.focus();
    }
  }, [submittedInquiry]);

  useEffect(() => {
    if (submitting || submittedInquiry || !pendingFocusFieldRef.current) {
      return;
    }
    const target = pendingFocusFieldRef.current;
    pendingFocusFieldRef.current = null;
    if (target === "name") nameRef.current?.focus();
    else if (target === "email") emailRef.current?.focus();
    else if (target === "phone") phoneRef.current?.focus();
    else if (target === "message") messageRef.current?.focus();
  }, [submitting, submittedInquiry, errors]);

  function getFirstInvalidField(
    nextErrors: ContactFieldErrors,
  ): keyof ContactFieldErrors | null {
    if (nextErrors.name) return "name";
    if (nextErrors.email) return "email";
    if (nextErrors.phone) return "phone";
    if (nextErrors.message) return "message";
    return null;
  }

  function focusFirstInvalidField(nextErrors: ContactFieldErrors) {
    const first = getFirstInvalidField(nextErrors);
    if (first === "name") nameRef.current?.focus();
    else if (first === "email") emailRef.current?.focus();
    else if (first === "phone") phoneRef.current?.focus();
    else if (first === "message") messageRef.current?.focus();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || inFlightRef.current) {
      return;
    }

    const validated = validateContactFormInput(
      {
        name,
        email,
        emailTypeMismatch: Boolean(emailRef.current?.validity.typeMismatch),
        countryCode,
        phone,
        message,
      },
      labels.validation,
    );

    if (!validated.ok) {
      setErrors(validated.errors);
      setFormError(null);
      focusFirstInvalidField(validated.errors);
      return;
    }

    setErrors({});
    setFormError(null);
    inFlightRef.current = true;
    setSubmitting(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await createInquiry(
        {
          topic,
          locale,
          ...validated.data,
        },
        controller.signal,
      );

      if (!mountedRef.current || controller.signal.aborted) {
        return;
      }

      // Immediately clear PII from React state upon confirmation.
      setName("");
      setEmail("");
      setCountryCode(DEFAULT_PHONE_COUNTRY_CODE);
      setPhone("");
      setMessage("");
      setErrors({});
      setFormError(null);
      setSubmittedInquiry(response.inquiry);
    } catch (error) {
      if (
        !mountedRef.current ||
        controller.signal.aborted ||
        isAbortError(error)
      ) {
        return;
      }

      const mapped = mapInquiryApiError(error, {
        validation: labels.validation,
        errors: labels.errors,
      });
      if (Object.keys(mapped.fieldErrors).length > 0) {
        pendingFocusFieldRef.current = getFirstInvalidField(mapped.fieldErrors);
        setErrors(mapped.fieldErrors);
      }
      if (mapped.formError) {
        setFormError(mapped.formError);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  function handleSendAnother() {
    shouldFocusNameRef.current = true;
    setSubmittedInquiry(null);
    setErrors({});
    setFormError(null);
  }

  if (submittedInquiry) {
    return (
      <ContactSuccessCard
        inquiry={submittedInquiry}
        labels={labels.confirmation}
        onSendAnother={handleSendAnother}
      />
    );
  }

  const visiblePhoneHint = errors.phone ? undefined : labels.phoneHint;
  const nameA11y = getFieldA11yProps("contact-name", { error: errors.name });
  const emailA11y = getFieldA11yProps("contact-email", { error: errors.email });
  const phoneA11y = getFieldA11yProps("contact-phone", {
    hint: visiblePhoneHint,
    error: errors.phone,
  });
  const messageA11y = getFieldA11yProps("contact-message", {
    error: errors.message,
  });

  return (
    /* Never fall back to a GET containing inquiry details. */
    <form
      method="dialog"
      noValidate
      aria-busy={submitting || undefined}
      onSubmit={(event) => void handleSubmit(event)}
      className={styles.form}
    >
      <FormField
        id="contact-name"
        label={labels.nameLabel}
        error={errors.name}
        surface="light"
        className={styles.field}
      >
        <input
          ref={nameRef}
          {...nameA11y}
          type="text"
          autoComplete="name"
          required
          disabled={submitting}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name)
              setErrors((prev) => ({ ...prev, name: undefined }));
            if (formError) setFormError(null);
          }}
          placeholder={labels.namePlaceholder}
          className={cn(styles.input, errors.name && styles.inputError)}
        />
      </FormField>

      <FormField
        id="contact-email"
        label={labels.emailLabel}
        error={errors.email}
        surface="light"
        className={styles.field}
      >
        <input
          ref={emailRef}
          {...emailA11y}
          type="email"
          dir="ltr"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          disabled={submitting}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email)
              setErrors((prev) => ({ ...prev, email: undefined }));
            if (formError) setFormError(null);
          }}
          placeholder={labels.emailPlaceholder}
          className={cn(
            styles.input,
            "rtl:text-right",
            errors.email && styles.inputError,
          )}
        />
      </FormField>

      <FormField
        id="contact-phone"
        label={labels.phoneLabel}
        hint={visiblePhoneHint}
        error={errors.phone}
        surface="light"
        className={styles.field}
      >
        <PhoneInput
          ref={phoneRef}
          {...phoneA11y}
          surface="light"
          shape="pill"
          required
          disabled={submitting}
          error={Boolean(errors.phone)}
          countryCode={countryCode}
          onCountryCodeChange={(nextCode) => {
            setCountryCode(nextCode);
            if (errors.phone)
              setErrors((prev) => ({ ...prev, phone: undefined }));
            if (formError) setFormError(null);
          }}
          countryLabel={labels.countryCode}
          autoComplete="tel-national"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            if (errors.phone)
              setErrors((prev) => ({ ...prev, phone: undefined }));
            if (formError) setFormError(null);
          }}
          placeholder={labels.phonePlaceholder}
          className={cn(
            "h-[54px] min-h-0 border-[1.5px] border-transparent bg-[#f4f6fa] text-base leading-normal text-[#090909] placeholder:text-[#606568] hover:border-transparent focus:border-[#81603c]",
            errors.phone && "border-danger-fg focus:border-danger-fg",
          )}
        />
      </FormField>

      <FormField
        id="contact-message"
        label={labels.messageLabel}
        error={errors.message}
        surface="light"
        className={styles.field}
      >
        <textarea
          ref={messageRef}
          {...messageA11y}
          required
          disabled={submitting}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (errors.message)
              setErrors((prev) => ({ ...prev, message: undefined }));
            if (formError) setFormError(null);
          }}
          placeholder={labels.messagePlaceholder}
          className={cn(styles.textarea, errors.message && styles.inputError)}
        />
      </FormField>

      {formError ? (
        <Alert variant="danger" surface="light" data-contact-form-error>
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {!hydrated && <p>{labels.requiresJavaScript}</p>}
      <button
        type="submit"
        disabled={!hydrated || submitting}
        className={`primary-cta ${styles.submitButton}`}
      >
        {submitting ? labels.submitting : labels.submit}
      </button>
    </form>
  );
}
