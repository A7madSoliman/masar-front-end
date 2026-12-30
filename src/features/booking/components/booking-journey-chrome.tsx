"use client";

import { Building2, Check } from "lucide-react";
import type { AuthSessionValue } from "@/features/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import type { PackageId } from "../model/handoff";
import {
  steps,
  type Action,
  type CorporateContext,
  type Step,
} from "../model/journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];
type PackageLabels = Partial<Record<PackageId, string>>;

export function BookingStepper({
  step,
  labels,
}: {
  step: Step;
  labels: Labels;
}) {
  const currentIndex = steps.indexOf(step);
  const stepProgress = labels.stepOf
    .replace("{current}", String(currentIndex + 1))
    .replace("{total}", String(steps.length));

  return (
    <div className="space-y-4">
      <div className="space-y-2 lg:hidden" data-booking-stepper-mobile>
        <p
          className="text-sm font-medium text-brand-primary"
          data-booking-step-progress
        >
          {stepProgress} — {labels[step]}
        </p>
        <div
          className="h-1.5 overflow-hidden rounded-[var(--radius-pill)] bg-surface-subtle"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={currentIndex + 1}
          aria-label={stepProgress}
        >
          <div
            className="h-full rounded-[var(--radius-pill)] [background-image:var(--gradient-brand-cta)] transition-[width] duration-[var(--duration-normal)] ease-[var(--ease-standard)]"
            style={{
              width: `${((currentIndex + 1) / steps.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <ol
        className="hidden gap-3 lg:grid lg:grid-cols-7"
        data-booking-stepper-desktop
      >
        {steps.map((item, index) => {
          const state =
            item === step
              ? "active"
              : index < currentIndex
                ? "completed"
                : "upcoming";
          return (
            <li
              key={item}
              aria-current={item === step ? "step" : undefined}
              data-step-state={state}
              className={cn(
                "flex min-h-16 items-start gap-2 rounded-[var(--radius-md)] border px-3 py-3 text-sm transition-colors",
                state === "active" &&
                  "border-brand-primary bg-brand-primary/10 text-brand-primary shadow-[var(--shadow-gold-glow)]",
                state === "completed" &&
                  "border-border-gold bg-surface-elevated text-foreground",
                state === "upcoming" &&
                  "border-border bg-surface/40 text-foreground-muted",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-pill)] border text-xs font-semibold",
                  state === "active" &&
                    "border-brand-primary bg-brand-primary text-brand-ink",
                  state === "completed" &&
                    "border-brand-primary/50 bg-brand-primary/15 text-brand-primary",
                  state === "upcoming" &&
                    "border-border text-foreground-subtle",
                )}
              >
                {state === "completed" ? (
                  <Check aria-hidden="true" className="size-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="min-w-0 font-medium leading-snug">
                {labels[item]}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function BookingContextBanners({
  session,
  labels,
  corporate,
  packageId,
  packageLabels,
  step,
  paymentLocked,
  holdCreating,
  renewingHold,
  dispatch,
}: {
  session: AuthSessionValue | null;
  labels: Labels;
  corporate: CorporateContext | null;
  packageId?: PackageId;
  packageLabels?: PackageLabels;
  step: Step;
  paymentLocked: boolean;
  holdCreating: boolean;
  renewingHold: boolean;
  dispatch: (action: Action) => void;
}) {
  return (
    <>
      {session?.status === "authenticated" &&
        session.memberships.length > 0 &&
        step !== "confirmation" && (
          <div
            data-booking-scope-switcher
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-3 text-sm"
          >
            <div className="space-y-0.5">
              <p className="font-medium text-foreground-strong">
                {labels.bookingScopeLabel}
              </p>
              {session.user && (
                <p className="text-xs text-foreground-muted">
                  {labels.signedInAs.replace("{email}", session.user.email)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                shape="pill"
                variant={!corporate ? "primary" : "outline"}
                aria-pressed={!corporate}
                disabled={paymentLocked || holdCreating}
                onClick={() =>
                  dispatch({ type: "setCorporateContext", corporate: null })
                }
              >
                {labels.personalScope}
              </Button>
              {session.memberships.map((membership) => {
                const isSelected =
                  corporate?.organizationId === membership.organizationId;
                return (
                  <Button
                    key={membership.memberId}
                    type="button"
                    size="sm"
                    shape="pill"
                    variant={isSelected ? "primary" : "outline"}
                    aria-pressed={isSelected}
                    disabled={paymentLocked || holdCreating}
                    onClick={() =>
                      dispatch({
                        type: "setCorporateContext",
                        corporate: {
                          organizationId: membership.organizationId,
                          organizationName: membership.organizationName,
                        },
                      })
                    }
                  >
                    {session.memberships.length > 1
                      ? `${labels.corporateScope}: ${membership.organizationName}`
                      : labels.corporateScope}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

      {corporate && step !== "confirmation" && (
        <div
          data-corporate-context
          className="flex flex-wrap items-start gap-3 rounded-[var(--radius-md)] border border-brand-primary/30 bg-brand-primary/10 p-3 text-sm"
        >
          <Building2
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-brand-primary"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{labels.corporateBadge}</Badge>
              <span className="font-medium text-foreground">
                {labels.corporateTitle}
              </span>
            </div>
            <p className="text-foreground-muted">
              {labels.corporateNotice.replace(
                "{organization}",
                corporate.organizationName,
              )}
            </p>
          </div>
        </div>
      )}

      {packageId && step !== "confirmation" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-3 text-sm shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{labels.packageSelected}</Badge>
            <span className="font-medium text-foreground">
              {packageLabels?.[packageId] ?? packageId}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={holdCreating || renewingHold || paymentLocked}
            onClick={() => dispatch({ type: "clearPackage" })}
          >
            {labels.clearPackage}
          </Button>
        </div>
      )}
    </>
  );
}
