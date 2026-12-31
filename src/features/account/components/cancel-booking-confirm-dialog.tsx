"use client";

import { useEffect, useId, useRef } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AppMessages } from "@/lib/i18n/messages";

type CancelLabels = AppMessages["account"]["bookings"]["cancel"];

export interface CancelBookingConfirmDialogProps {
  open: boolean;
  reference: string | null;
  pending: boolean;
  errorMessage: string | null;
  labels: CancelLabels;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Accessible native modal `<dialog>` requiring explicit user confirmation
 * before calling `POST /api/v1/account/bookings/:reference/cancel`.
 */
export function CancelBookingConfirmDialog({
  open,
  reference,
  pending,
  errorMessage,
  labels,
  onConfirm,
  onClose,
}: CancelBookingConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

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

  function requestClose() {
    if (pending) return;
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      data-cancel-booking-dialog
      aria-labelledby={open ? titleId : undefined}
      aria-describedby={open ? descriptionId : undefined}
      onCancel={(event) => {
        if (pending) {
          event.preventDefault();
        }
      }}
      onClose={() => {
        if (!pending) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface-light p-0 text-foreground shadow-[0_24px_64px_rgb(0_0_0/0.3)] backdrop:bg-black/65 print:hidden"
    >
      {open ? (
        <div className="surface-light p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger-fg"
              >
                <AlertTriangle className="size-5" />
              </span>
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="masar-heading-sm text-foreground-strong"
                >
                  {labels.dialogTitle}
                </h2>
                <p
                  id={descriptionId}
                  className="mt-1 text-sm text-foreground-muted"
                >
                  {labels.dialogDescription}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-cancel-booking-close
              disabled={pending}
              onClick={requestClose}
              aria-label={labels.close}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-field text-foreground-muted transition-colors hover:border-border-gold hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          {reference ? (
            <div className="mt-4 rounded-[var(--radius-sm)] border border-border/80 bg-surface-field/70 px-3.5 py-2.5">
              <p className="text-xs font-medium text-foreground-muted">
                {labels.referenceLabel}
              </p>
              <bdi
                dir="ltr"
                data-cancel-booking-reference
                className="mt-0.5 block text-sm font-semibold tracking-wide text-foreground"
              >
                {reference}
              </bdi>
            </div>
          ) : null}

          <p className="mt-3 rounded-[var(--radius-sm)] border border-border/70 bg-brand-soft/45 p-3 text-xs leading-relaxed text-foreground-muted">
            {labels.refundNotice}
          </p>

          {errorMessage ? (
            <div className="mt-3" data-cancel-booking-dialog-error>
              <Alert variant="danger" surface="light">
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            </div>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              autoFocus
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              disabled={pending}
              data-cancel-booking-keep
              onClick={requestClose}
              className="min-h-11 w-full sm:w-auto"
            >
              {labels.keepBooking}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="md"
              shape="pill"
              loading={pending}
              loadingLabel={labels.cancelling}
              data-cancel-booking-confirm
              onClick={onConfirm}
              className="min-h-11 w-full sm:w-auto"
            >
              {labels.confirm}
            </Button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
