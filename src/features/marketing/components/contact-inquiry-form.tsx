"use client";

import { useRef, useState } from "react";
import { Mail, Phone, User } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface ContactFormLabels {
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  phoneLabel: string;
  phoneHint: string;
  phonePlaceholder: string;
  messageLabel: string;
  messagePlaceholder: string;
  submit: string;
  previewTitle: string;
  previewNotice: string;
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Client-side validated Contact inquiry preview with honest pre-launch status notice.
 */
export function ContactInquiryForm({ labels }: { labels: ContactFormLabels }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [previewed, setPreviewed] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = labels.validation.nameRequired;
    if (!EMAIL_PATTERN.test(email.trim()))
      next.email = labels.validation.emailInvalid;
    if (phone.trim().length < 5) next.phone = labels.validation.phoneRequired;
    if (message.trim().length < 10)
      next.message = labels.validation.messageRequired;
    return next;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setPreviewed(false);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.phone) phoneRef.current?.focus();
      else if (nextErrors.message) messageRef.current?.focus();
      return;
    }

    setPreviewed(true);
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
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormField
        id="contact-name"
        label={labels.nameLabel}
        error={errors.name}
        required
        surface="light"
      >
        <Input
          ref={nameRef}
          {...nameA11y}
          name="name"
          autoComplete="name"
          surface="light"
          shape="pill"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name)
              setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          placeholder={labels.namePlaceholder}
          startAdornment={<User className="size-4" />}
          error={Boolean(errors.name)}
        />
      </FormField>

      <FormField
        id="contact-email"
        label={labels.emailLabel}
        error={errors.email}
        required
        surface="light"
      >
        <Input
          ref={emailRef}
          {...emailA11y}
          type="email"
          name="email"
          autoComplete="email"
          surface="light"
          shape="pill"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email)
              setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          placeholder={labels.emailPlaceholder}
          startAdornment={<Mail className="size-4" />}
          error={Boolean(errors.email)}
        />
      </FormField>

      <FormField
        id="contact-phone"
        label={labels.phoneLabel}
        hint={labels.phoneHint}
        error={errors.phone}
        required
        surface="light"
      >
        <Input
          ref={phoneRef}
          {...phoneA11y}
          type="tel"
          name="phone"
          autoComplete="tel"
          dir="ltr"
          surface="light"
          shape="pill"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            if (errors.phone)
              setErrors((prev) => ({ ...prev, phone: undefined }));
          }}
          placeholder={labels.phonePlaceholder}
          startAdornment={<Phone className="size-4" />}
          error={Boolean(errors.phone)}
        />
      </FormField>

      <FormField
        id="contact-message"
        label={labels.messageLabel}
        error={errors.message}
        required
        surface="light"
      >
        <Textarea
          ref={messageRef}
          {...messageA11y}
          name="message"
          surface="light"
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (errors.message)
              setErrors((prev) => ({ ...prev, message: undefined }));
          }}
          placeholder={labels.messagePlaceholder}
          error={Boolean(errors.message)}
        />
      </FormField>

      <Button type="submit" variant="secondary" size="lg" className="w-full">
        {labels.submit}
      </Button>

      {previewed ? (
        <Alert variant="info" surface="light">
          <AlertTitle>{labels.previewTitle}</AlertTitle>
          <AlertDescription>{labels.previewNotice}</AlertDescription>
        </Alert>
      ) : null}
    </form>
  );
}
