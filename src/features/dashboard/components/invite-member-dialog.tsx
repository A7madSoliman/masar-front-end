"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ChevronDown, UserPlus, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { fieldControlVariants } from "@/components/ui/field-control";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import type { InviteSubmitResult } from "../hooks/use-corporate-members";
import {
  validateInviteMemberInput,
  type InviteValidationError,
} from "../model/members";
import type { CorporateRole } from "../model/types";

type MembersLabels = AppMessages["dashboard"]["members"];
type InviteDialogLabels = MembersLabels["inviteDialog"];

function getValidationMessage(
  error: InviteValidationError,
  labels: InviteDialogLabels["errors"],
): string {
  switch (error) {
    case "fullNameTooShort":
      return labels.fullNameTooShort;
    case "fullNameTooLong":
      return labels.fullNameTooLong;
    case "fullNameInvalidChars":
      return labels.fullNameInvalidChars;
    case "invalidEmail":
      return labels.invalidEmail;
    case "invalidRole":
      return labels.invalidRole;
  }
}

function InviteMemberForm({
  labels,
  onCancel,
  onInvite,
}: {
  labels: MembersLabels;
  onCancel: () => void;
  onInvite: (payload: {
    email: string;
    role: CorporateRole;
    fullName?: string;
  }) => Promise<InviteSubmitResult>;
}) {
  const copy = labels.inviteDialog;
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CorporateRole>("employee");
  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [roleError, setRoleError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameId = useId();
  const emailId = useId();
  const roleId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const roleRef = useRef<HTMLSelectElement>(null);

  const visibleNameHint = nameError ? undefined : copy.fullNameHint;
  const visibleEmailHint = emailError ? undefined : copy.emailHint;
  const visibleRoleHint = roleError ? undefined : copy.roleHint;
  const nameA11y = getFieldA11yProps(nameId, {
    hint: visibleNameHint,
    error: nameError,
  });
  const emailA11y = getFieldA11yProps(emailId, {
    hint: visibleEmailHint,
    error: emailError,
  });
  const roleA11y = getFieldA11yProps(roleId, {
    hint: visibleRoleHint,
    error: roleError,
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const validated = validateInviteMemberInput({ fullName, email, role });

    if (!validated.ok) {
      const message = getValidationMessage(validated.error, copy.errors);
      if (
        validated.error === "fullNameTooShort" ||
        validated.error === "fullNameTooLong" ||
        validated.error === "fullNameInvalidChars"
      ) {
        setNameError(message);
        nameRef.current?.focus();
      } else if (validated.error === "invalidRole") {
        setRoleError(message);
        roleRef.current?.focus();
      } else {
        setEmailError(message);
        emailRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      const result = await onInvite(validated.payload);
      if (result.ok) {
        onCancel();
        return;
      }

      if (result.fieldErrors.fullName) {
        setNameError(result.fieldErrors.fullName);
      }
      if (result.fieldErrors.email) {
        setEmailError(result.fieldErrors.email);
      }
      if (result.fieldErrors.role) {
        setRoleError(result.fieldErrors.role);
      }
      if (result.formError) {
        setFormError(result.formError);
      }

      if (result.fieldErrors.fullName) {
        nameRef.current?.focus();
      } else if (result.fieldErrors.email) {
        emailRef.current?.focus();
      } else if (result.fieldErrors.role) {
        roleRef.current?.focus();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      method="dialog"
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain border-t border-border/70 px-5 py-4 sm:space-y-4 sm:px-7 sm:py-5">
        {formError ? (
          <Alert variant="danger" surface="light" data-invite-form-error>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        <FormField
          id={nameId}
          label={
            <>
              {copy.fullName}
              <span className="ms-1 text-xs font-normal text-foreground-muted">
                ({copy.optional})
              </span>
            </>
          }
          hint={visibleNameHint}
          error={nameError}
          surface="light"
        >
          <Input
            ref={nameRef}
            {...nameA11y}
            data-invite-full-name
            type="text"
            autoComplete="name"
            autoFocus
            disabled={submitting}
            value={fullName}
            error={Boolean(nameError)}
            onChange={(event) => {
              setFullName(event.target.value);
              if (nameError) setNameError(undefined);
            }}
            surface="light"
            shape="pill"
            className="h-12 min-h-12 px-4 py-2 text-base"
          />
        </FormField>

        <FormField
          id={emailId}
          label={copy.email}
          hint={visibleEmailHint}
          error={emailError}
          required
          surface="light"
        >
          <Input
            ref={emailRef}
            {...emailA11y}
            data-invite-email
            type="email"
            dir="ltr"
            required
            disabled={submitting}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) setEmailError(undefined);
            }}
            placeholder={copy.emailPlaceholder}
            error={Boolean(emailError)}
            surface="light"
            shape="pill"
            className="h-12 min-h-12 px-4 py-2 text-base"
          />
        </FormField>

        <FormField
          id={roleId}
          label={copy.role}
          hint={visibleRoleHint}
          error={roleError}
          surface="light"
        >
          <div className="relative">
            <select
              ref={roleRef}
              {...roleA11y}
              data-invite-role
              disabled={submitting}
              value={role}
              onChange={(event) => {
                setRole(event.target.value as CorporateRole);
                if (roleError) setRoleError(undefined);
              }}
              className={cn(
                fieldControlVariants({ surface: "light", shape: "pill" }),
                "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base",
              )}
            >
              <option value="employee">{labels.roles.employee}</option>
              <option value="admin">{labels.roles.admin}</option>
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
            />
          </div>
        </FormField>
      </div>

      <div className="shrink-0 border-t border-border/70 bg-surface-light px-5 py-3.5 sm:px-7 sm:py-4">
        <div className="flex flex-col-reverse gap-2 min-[360px]:flex-row min-[360px]:justify-end">
          <Button
            type="button"
            variant="outline"
            size="md"
            shape="pill"
            data-invite-cancel
            disabled={submitting}
            onClick={onCancel}
            className="min-h-12 w-full px-4 sm:w-auto sm:flex-none sm:px-5 min-[360px]:w-auto min-[360px]:flex-1"
          >
            {copy.cancel}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            shape="pill"
            data-invite-submit
            disabled={submitting}
            className="min-h-12 w-full px-4 sm:w-auto sm:flex-none sm:px-5 min-[360px]:w-auto min-[360px]:flex-1"
          >
            {submitting ? copy.submitting : copy.submit}
          </Button>
        </div>
      </div>
    </form>
  );
}

export interface InviteMemberDialogProps {
  open: boolean;
  labels: MembersLabels;
  onClose: () => void;
  onInvite: (payload: {
    email: string;
    role: CorporateRole;
    fullName?: string;
  }) => Promise<InviteSubmitResult>;
}

/**
 * Native modal invite dialog. The browser owns focus containment, Escape
 * dismissal and focus return; the controlled form never emits URL names.
 */
export function InviteMemberDialog({
  open,
  labels,
  onClose,
  onInvite,
}: InviteMemberDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
      dialog.dispatchEvent(new Event("close"));
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        dialog.dispatchEvent(new Event("close"));
      }
    }
  }, [open]);

  const copy = labels.inviteDialog;

  return (
    <dialog
      ref={dialogRef}
      data-invite-dialog
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
      className="fixed top-1/2 right-auto bottom-auto left-1/2 m-0 max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] max-w-none -translate-x-1/2 -translate-y-1/2 overflow-hidden overscroll-contain rounded-[24px] border-0 bg-transparent p-0 text-foreground backdrop:bg-black/60 backdrop:overscroll-contain"
    >
      {open ? (
        <div className="surface-light flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-[24px] border border-border bg-surface-light text-foreground shadow-[var(--shadow-card)]">
          <div className="relative shrink-0 px-5 pt-4 pb-3 sm:px-7 sm:pt-6 sm:pb-4">
            <button
              type="button"
              data-invite-close
              onClick={requestClose}
              aria-label={copy.close}
              className="absolute end-3 top-3 inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface-field text-foreground-muted transition-colors hover:border-border-gold hover:text-foreground"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            <div className="flex flex-col items-center gap-1.5 px-10 text-center sm:gap-2">
              <span
                aria-hidden="true"
                className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link sm:size-14"
              >
                <UserPlus className="size-5 sm:size-6" />
              </span>
              <h2
                id={titleId}
                className="masar-heading-md text-foreground-strong"
              >
                {copy.title}
              </h2>
              <p
                id={descriptionId}
                className="max-w-md text-sm leading-relaxed text-foreground-muted"
              >
                {copy.description}
              </p>
            </div>
          </div>

          <InviteMemberForm
            labels={labels}
            onCancel={requestClose}
            onInvite={onInvite}
          />
        </div>
      ) : null}
    </dialog>
  );
}
