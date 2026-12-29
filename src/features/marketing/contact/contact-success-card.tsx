"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
import type { PublicInquiryApiDto } from "@/lib/api/inquiries";
import { Link } from "@/lib/i18n/navigation";
import styles from "./contact-page.module.css";

export interface ContactSuccessLabels {
  title: string;
  description: string;
  referenceLabel: string;
  sendAnother: string;
  returnHome: string;
}

export interface ContactSuccessCardProps {
  inquiry: PublicInquiryApiDto;
  labels: ContactSuccessLabels;
  onSendAnother: () => void;
}

/**
 * Calm inline confirmation panel rendered inside the Contact form card after a
 * `201 Created` response from `POST /api/v1/inquiries`.
 */
export function ContactSuccessCard({
  inquiry,
  labels,
  onSendAnother,
}: ContactSuccessCardProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      data-contact-confirmation
      className={styles.confirmationCard}
    >
      <span className={styles.confirmationBadge} aria-hidden="true">
        <CheckCircle2 className="size-8" />
      </span>

      <div className={styles.confirmationCopy}>
        <h3 ref={headingRef} tabIndex={-1} className={styles.confirmationTitle}>
          {labels.title}
        </h3>
        <p className={styles.confirmationDescription}>{labels.description}</p>
      </div>

      <div className={styles.referenceBox}>
        <span className={styles.referenceLabel}>{labels.referenceLabel}</span>
        <span
          dir="ltr"
          data-inquiry-reference
          className={styles.referenceValue}
        >
          {inquiry.reference}
        </span>
      </div>

      <div className={styles.confirmationActions}>
        <button
          type="button"
          onClick={onSendAnother}
          className={`primary-cta ${styles.confirmationPrimary}`}
        >
          {labels.sendAnother}
        </button>
        <Link href="/" className={styles.confirmationSecondary}>
          {labels.returnHome}
        </Link>
      </div>
    </div>
  );
}
