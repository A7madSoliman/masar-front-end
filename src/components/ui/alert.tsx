import type { ComponentPropsWithoutRef } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export const alertVariants = cva(
  "flex items-start gap-3 rounded-[var(--radius-sm)] border p-4 text-start",
  {
    variants: {
      variant: {
        info: "",
        success: "",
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
      variant: "info",
      surface: "dark",
    },
  },
);

const ALERT_ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
} as const;

export interface AlertProps
  extends ComponentPropsWithoutRef<"div">, VariantProps<typeof alertVariants> {}

/**
 * Semantic feedback banner combining color, border and status iconography.
 */
export function Alert({
  variant = "info",
  surface = "dark",
  role,
  className,
  children,
  ...props
}: AlertProps) {
  const resolvedVariant = variant ?? "info";
  const Icon = ALERT_ICONS[resolvedVariant];
  const resolvedRole =
    role ??
    (resolvedVariant === "danger" || resolvedVariant === "warning"
      ? "alert"
      : "status");

  return (
    <div
      role={resolvedRole}
      className={cn(
        alertVariants({ variant: resolvedVariant, surface }),
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">{children}</div>
    </div>
  );
}

export function AlertTitle({
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      className={cn("text-sm font-semibold leading-snug", className)}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      className={cn("text-sm leading-relaxed opacity-95", className)}
      {...props}
    />
  );
}
