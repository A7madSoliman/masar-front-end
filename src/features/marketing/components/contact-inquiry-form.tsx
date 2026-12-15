"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { getFieldA11yProps } from "@/components/ui/form-field";
import { ContactPreviewDialog } from "./contact-preview-dialog";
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
    emailInvalid: string;
    phoneRequired: string;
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
const COUNTRY_CODES = ["+20", "+33", "+971", "+966", "+44", "+1"] as const;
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
  const [countryCode, setCountryCode] = useState<string>("+20");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dialogOpen, setDialogOpen] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = labels.validation.nameRequired;
    if (
      emailRef.current?.validity.typeMismatch ||
      !EMAIL_PATTERN.test(email.trim())
    )
      next.email = labels.validation.emailInvalid;
    if (
      !/^\+?[\p{Nd}\s().-]+$/u.test(phone.trim()) ||
      (phone.match(/\p{Nd}/gu)?.length ?? 0) < 5
    )
      next.phone = labels.validation.phoneRequired;
    if (message.trim().length < 10)
      next.message = labels.validation.messageRequired;
    return next;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setDialogOpen(false);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.phone) phoneRef.current?.focus();
      else if (nextErrors.message) messageRef.current?.focus();
      return;
    }

    setDialogOpen(true);
  }

  const nameA11y = getFieldA11yProps("contact-name", { error: errors.name });
  const emailA11y = getFieldA11yProps("contact-email", { error: errors.email });
  const phoneA11y = getFieldA11yProps("contact-phone", {
    hint: labels.phoneHint,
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
        <div className={styles.field}>
          <label htmlFor="contact-name" className={styles.label}>
            {labels.nameLabel}
          </label>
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
            className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
          />
          {errors.name ? (
            <p
              id="contact-name-error"
              role="alert"
              className={styles.fieldError}
            >
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="contact-email" className={styles.label}>
            {labels.emailLabel}
          </label>
          <input
            ref={emailRef}
            {...emailA11y}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email)
                setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder={labels.emailPlaceholder}
            className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
          />
          {errors.email ? (
            <p
              id="contact-email-error"
              role="alert"
              className={styles.fieldError}
            >
              {errors.email}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="contact-phone" className={styles.label}>
            {labels.phoneLabel}
          </label>
          <div
            className={`${styles.phoneWrap} ${errors.phone ? styles.phoneWrapError : ""}`}
          >
            <div className={styles.countryWrap}>
              <select
                aria-label={labels.countryCode}
                autoComplete="tel-country-code"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className={styles.countrySelect}
              >
                {COUNTRY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/contact/icon-caret-down.svg"
                alt=""
                aria-hidden="true"
                width={14}
                height={14}
                className={styles.countryCaret}
              />
            </div>
            <input
              ref={phoneRef}
              {...phoneA11y}
              type="tel"
              autoComplete="tel-national"
              required
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone)
                  setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              placeholder={labels.phonePlaceholder}
              className={styles.phoneInput}
            />
          </div>
          <p id="contact-phone-hint" className={styles.fieldHint}>
            {labels.phoneHint}
          </p>
          {errors.phone ? (
            <p
              id="contact-phone-error"
              role="alert"
              className={styles.fieldError}
            >
              {errors.phone}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="contact-message" className={styles.label}>
            {labels.messageLabel}
          </label>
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
            className={`${styles.textarea} ${errors.message ? styles.inputError : ""}`}
          />
          {errors.message ? (
            <p
              id="contact-message-error"
              role="alert"
              className={styles.fieldError}
            >
              {errors.message}
            </p>
          ) : null}
        </div>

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
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={labels.previewTitle}
        notice={labels.previewNotice}
        returnHomeLabel={labels.popupReturnHome}
        closeLabel={labels.popupClose}
      />
    </>
  );
}
