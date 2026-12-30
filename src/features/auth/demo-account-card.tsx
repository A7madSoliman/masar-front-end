"use client";

import { ChevronDown, KeyRound, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DemoAccountCredentials } from "./demo-account";
import type { AuthLabels } from "./simulation";

export type DemoAccountCardLabels = AuthLabels["login"]["demo"];

/**
 * Subtle collapsible portfolio demo disclosure built with native `<details>`/`<summary>`.
 * Keeps the disclosure marker adjacent to the trigger label, avoids headings inside `<summary>`,
 * and never auto-submits credentials.
 */
export function DemoAccountCard({
  credentials,
  labels,
  disabled = false,
  filled = false,
  onFill,
}: {
  credentials: DemoAccountCredentials;
  labels: DemoAccountCardLabels;
  disabled?: boolean;
  filled?: boolean;
  onFill: (credentials: DemoAccountCredentials) => void;
}) {
  return (
    <details
      data-demo-account-card
      className="group w-full rounded-[16px] border border-[#d9c49e]/75 bg-[#fbf8f2] text-start text-[#191c1d] transition-colors"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[16px] px-4 py-3 text-sm font-semibold text-[#191c1d] select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-[#9b7433] -rotate-90 transition-transform duration-200 rtl:rotate-90 group-open:rotate-0"
        />
        <Sparkles
          aria-hidden="true"
          className="size-4 shrink-0 text-[#b08642]"
        />
        <span className="min-w-0 flex-1">{labels.trigger}</span>
        <span className="shrink-0 rounded-full border border-[#d9c49e] bg-[#f4ebd8] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#7c5c22]">
          {labels.badge}
        </span>
      </summary>

      <div className="space-y-3 border-t border-[#e7d9bf]/80 px-4 pt-3 pb-3.5 text-sm">
        <p className="text-xs leading-5 text-[#5b5f62]">{labels.hint}</p>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#e7d9bf] bg-white px-3 py-2 text-xs">
          <span className="font-medium text-[#5b5f62]">
            {labels.emailLabel}
          </span>
          <code
            dir="ltr"
            data-demo-account-email
            className="font-mono text-xs font-semibold text-[#191c1d]"
          >
            {credentials.email}
          </code>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          disabled={disabled}
          data-demo-account-fill
          onClick={() => onFill(credentials)}
          className="min-h-10 w-full border-[#c39754] bg-white text-sm font-semibold text-[#7c5c22] hover:bg-[#f4ebd8]/60"
        >
          <KeyRound aria-hidden="true" className="size-4 shrink-0" />
          <span>{labels.fillAction}</span>
        </Button>

        <p
          role="status"
          aria-live="polite"
          data-demo-account-status
          className={filled ? "text-xs font-medium text-[#1b6b42]" : "sr-only"}
        >
          {filled ? labels.filledStatus : ""}
        </p>
      </div>
    </details>
  );
}
