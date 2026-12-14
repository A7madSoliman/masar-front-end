import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 py-1 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        brand: "",
        neutral: "",
        success: "",
        info: "",
        warning: "",
        danger: "",
      },
      surface: {
        dark: "",
        light: "",
      },
    },
    compoundVariants: [
      {
        variant: "brand",
        surface: "dark",
        className:
          "border-brand-primary/40 bg-brand-primary/15 text-brand-primary",
      },
      {
        variant: "brand",
        surface: "light",
        className: "border-brand-secondary/35 bg-brand-soft text-[#6b4d29]",
      },
      {
        variant: "neutral",
        surface: "dark",
        className:
          "border-border-strong/50 bg-surface-subtle text-foreground-muted",
      },
      {
        variant: "neutral",
        surface: "light",
        className: "border-border bg-surface-field text-foreground-muted",
      },
      {
        variant: "success",
        surface: "dark",
        className:
          "border-success-dark-border bg-success-dark-bg text-success-dark-fg",
      },
      {
        variant: "success",
        surface: "light",
        className: "border-success-border bg-success-bg text-success-fg",
      },
      {
        variant: "info",
        surface: "dark",
        className: "border-info-dark-border bg-info-dark-bg text-info-dark-fg",
      },
      {
        variant: "info",
        surface: "light",
        className: "border-info-border bg-info-bg text-info-fg",
      },
      {
        variant: "warning",
        surface: "dark",
        className:
          "border-warning-dark-border bg-warning-dark-bg text-warning-dark-fg",
      },
      {
        variant: "warning",
        surface: "light",
        className: "border-warning-border bg-warning-bg text-warning-fg",
      },
      {
        variant: "danger",
        surface: "dark",
        className:
          "border-danger-dark-border bg-danger-dark-bg text-danger-dark-fg",
      },
      {
        variant: "danger",
        surface: "light",
        className: "border-danger-border bg-danger-bg text-danger-fg",
      },
    ],
    defaultVariants: {
      variant: "brand",
      surface: "dark",
    },
  },
);

export interface BadgeProps
  extends ComponentPropsWithoutRef<"span">, VariantProps<typeof badgeVariants> {
  icon?: ReactNode;
}

/**
 * Compact semantic status or category pill calibrated for dark and light surfaces.
 */
export function Badge({
  variant,
  surface,
  icon,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(badgeVariants({ variant, surface }), className)}
      {...props}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
