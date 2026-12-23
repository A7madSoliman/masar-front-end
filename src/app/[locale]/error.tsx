"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { useParams } from "next/navigation";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  getErrorFallbackCopy,
  resolveFallbackLocale,
} from "@/lib/i18n/fallback-copy";
import { cn } from "@/lib/utils";

export interface LocaleErrorProps {
  error: unknown;
  reset: () => void;
  retry?: () => void;
}

/**
 * Localized route error boundary. It renders only generic localized copy,
 * never the thrown message or stack, and keeps a single main landmark and h1.
 */
export default function LocaleError({ reset, retry }: LocaleErrorProps) {
  const params = useParams<{ locale?: string }>();
  const locale = resolveFallbackLocale(params?.locale);
  const copy = getErrorFallbackCopy(locale);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      data-error-boundary
      className="surface-ivory flex min-h-dvh flex-1 items-center justify-center bg-surface-ivory px-4 py-16 text-foreground sm:px-6"
    >
      <Card
        surface="light"
        padding="md"
        className="w-full max-w-xl space-y-5 rounded-[16px] border-border shadow-[var(--shadow-card)]"
      >
        <div className="flex items-center justify-between gap-4">
          <BrandMark brand={copy.brand} variant="header" />
          <span
            aria-hidden="true"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-border-gold bg-[#13100d] text-brand-primary"
          >
            <AlertTriangle className="size-5" />
          </span>
        </div>

        <header className="space-y-2">
          <p className="text-xs font-semibold tracking-[0.14em] text-brand-link uppercase">
            {copy.eyebrow}
          </p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="masar-heading-md text-foreground-strong focus:outline-none"
          >
            {copy.title}
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-foreground-muted">
            {copy.description}
          </p>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            variant="primary"
            size="lg"
            shape="pill"
            data-error-retry
            onClick={() => (retry ?? reset)()}
            className="min-h-12 w-full px-6 sm:w-auto"
          >
            <RotateCcw aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            <span>{copy.retry}</span>
          </Button>
          <a
            href={`/${locale}`}
            data-error-home
            className={cn(
              buttonVariants({
                variant: "outline",
                size: "lg",
                shape: "pill",
              }),
              "min-h-12 w-full justify-center px-6 sm:w-auto",
            )}
          >
            <Home aria-hidden="true" className="size-4" />
            <span>{copy.home}</span>
          </a>
        </div>
      </Card>
    </main>
  );
}
