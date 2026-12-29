"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { PhoneInput } from "@/components/ui/phone-input";
import { validateFullName } from "@/lib/validation/fields";
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  formatPhoneError,
  validatePhoneNumber,
} from "@/lib/validation/phone";
import { cn } from "@/lib/utils";
import {
  ContactPreviewDialog,
  type ContactPreviewDialogHandle,
} from "./contact-preview-dialog";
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
  previewTitle: string;
  previewNotice: string;
  requiresJavaScript: string;
  popupReturnHome: string;
  popupClose: string;
  validation: {
    nameRequired: string;
    nameTooShort: string;
    nameTooLong: string;
    emailInvalid: string;
    phoneRequired: string;
    phoneInvalid: string;
    phoneInvalidForCountry: string;
    messageRequired: string;
  };
}

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}

const subscribe = () => () => {};
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Client-side validated Contact inquiry preview with accessible pre-launch dialog.
 */
export function ContactInquiryForm({ labels }: { labels: ContactFormLabels }) {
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
  const [errors, setErrors] = useState<FieldErrors>({});
  const previewRef = useRef<ContactPreviewDialogHandle>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const nameIssue = validateFullName(name, { required: true });
    if (nameIssue === "required") next.name = labels.validation.nameRequired;
    else if (nameIssue === "tooShort")
      next.name = labels.validation.nameTooShort;
    else if (nameIssue === "tooLong") next.name = labels.validation.nameTooLong;

    if (
      emailRef.current?.validity.typeMismatch ||
      !EMAIL_PATTERN.test(email.trim())
    ) {
      next.email = labels.validation.emailInvalid;
    }

    const phoneResult = validatePhoneNumber(phone, {
      countryCode,
      required: true,
    });
    if (!phoneResult.ok) {
      next.phone = formatPhoneError(phoneResult, {
        required: labels.validation.phoneRequired,
        invalid: labels.validation.phoneInvalid,
        invalidForCountry: labels.validation.phoneInvalidForCountry,
      });
    }

    if (message.trim().length < 10) {
      next.message = labels.validation.messageRequired;
    }
    return next;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.phone) phoneRef.current?.focus();
      else if (nextErrors.message) messageRef.current?.focus();
      return;
    }

    previewRef.current?.show();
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
    <>
      {/* Never fall back to a GET containing inquiry details. */}
      <form
        method="dialog"
        noValidate
        onSubmit={handleSubmit}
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
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name)
                setErrors((prev) => ({ ...prev, name: undefined }));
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
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email)
                setErrors((prev) => ({ ...prev, email: undefined }));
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
            error={Boolean(errors.phone)}
            countryCode={countryCode}
            onCountryCodeChange={(nextCode) => {
              setCountryCode(nextCode);
              if (errors.phone)
                setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            countryLabel={labels.countryCode}
            autoComplete="tel-national"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errors.phone)
                setErrors((prev) => ({ ...prev, phone: undefined }));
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
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (errors.message)
                setErrors((prev) => ({ ...prev, message: undefined }));
            }}
            placeholder={labels.messagePlaceholder}
            className={cn(styles.textarea, errors.message && styles.inputError)}
          />
        </FormField>

        {!hydrated && <p>{labels.requiresJavaScript}</p>}
        <button
          type="submit"
          disabled={!hydrated}
          className={`primary-cta ${styles.submitButton}`}
        >
          {labels.submit}
        </button>
      </form>

      <ContactPreviewDialog
        ref={previewRef}
        title={labels.previewTitle}
        notice={labels.previewNotice}
        returnHomeLabel={labels.popupReturnHome}
        closeLabel={labels.popupClose}
      />
    </>
  );
}
