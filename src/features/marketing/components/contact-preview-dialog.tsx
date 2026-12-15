"use client";

import { useEffect, useId, useRef } from "react";
import { Link } from "@/lib/i18n/navigation";
import styles from "./contact-page.module.css";

export interface ContactPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  notice: string;
  returnHomeLabel: string;
  closeLabel: string;
}

const ILLUSTRATION_LAYERS = [
  {
    src: "/images/marketing/contact/popup-bg.svg",
    className: styles.illBg,
  },
  {
    src: "/images/marketing/contact/popup-plant.svg",
    className: styles.illPlant,
  },
  {
    src: "/images/marketing/contact/popup-chair.svg",
    className: styles.illChair,
  },
  {
    src: "/images/marketing/contact/popup-character.svg",
    className: styles.illCharacter,
  },
  {
    src: "/images/marketing/contact/popup-speech-bubble.svg",
    className: styles.illBubble,
  },
  {
    src: "/images/marketing/contact/popup-table.svg",
    className: styles.illTable,
  },
  {
    src: "/images/marketing/contact/popup-device.svg",
    className: styles.illDevice,
  },
] as const;

/**
 * Accessible native modal dialog presenting the Contact form's honest pre-launch preview notice.
 */
export function ContactPreviewDialog({
  open,
  onClose,
  title,
  notice,
  returnHomeLabel,
  closeLabel,
}: ContactPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const noticeId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleNativeClose);

    // Fallback light-dismiss for browsers without native <dialog closedby="any">
    let pressedOutside = false;
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const needsLightDismissFallback =
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype);

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (needsLightDismissFallback) {
      dialog.addEventListener("pointerdown", handlePointerDown);
      dialog.addEventListener("pointerup", handlePointerUp);
    }

    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      if (needsLightDismissFallback) {
        dialog.removeEventListener("pointerdown", handlePointerDown);
        dialog.removeEventListener("pointerup", handlePointerUp);
      }
    };
  }, [onClose]);

  function handleDismiss() {
    const dialog = dialogRef.current;
    if (dialog?.open && typeof dialog.close === "function") {
      dialog.close();
    } else {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={noticeId}
      className={styles.dialog}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label={closeLabel}
        className={styles.dialogClose}
      >
        <span aria-hidden="true">&times;</span>
      </button>

      <div className={styles.dialogBody}>
        <div className={styles.illustration} aria-hidden="true">
          {ILLUSTRATION_LAYERS.map((layer) => (
            <span
              key={layer.src}
              className={`${styles.illLayer} ${layer.className}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={layer.src} alt="" className={styles.illImg} />
            </span>
          ))}
        </div>

        <div className={styles.dialogCopy}>
          <h2 id={titleId} className={styles.dialogTitle}>
            {title}
          </h2>
          <p id={noticeId} className={styles.dialogNotice}>
            {notice}
          </p>
        </div>

        <Link
          href="/"
          onClick={handleDismiss}
          className={`primary-cta ${styles.dialogAction}`}
        >
          {returnHomeLabel}
        </Link>
      </div>
    </dialog>
  );
}
