"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";

export interface WorkspaceDrawerProps {
  id?: string;
  brand: string;
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}

/**
 * Narrow-viewport workspace navigation. A native modal `<dialog>` provides
 * focus containment, Escape dismissal and focus return to the trigger.
 */
export function WorkspaceDrawer({
  id,
  brand,
  open,
  onClose,
  title,
  closeLabel,
  children,
}: WorkspaceDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overscroll-contain bg-transparent p-0 text-white backdrop:bg-black/60 backdrop:overscroll-contain lg:hidden print:hidden"
    >
      {open ? (
        <div className="flex h-full w-[min(18rem,85vw)] flex-col border-e border-workspace-gold bg-black">
          <div className="flex h-16 shrink-0 items-center justify-between gap-3 px-4">
            <BrandMark brand={brand} variant="header" />
            <button
              autoFocus
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex size-11 items-center justify-center rounded-[var(--radius-xs)] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {children}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
