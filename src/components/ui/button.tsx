import type { ComponentPropsWithoutRef } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium",
    "transition-[background-color,border-color,color,box-shadow,filter,transform]",
    "duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
    "enabled:motion-safe:active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    "cursor-pointer select-none",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-brand-gradient text-brand-ink font-semibold border border-transparent shadow-[var(--shadow-cta)] hover:brightness-105",
        secondary:
          "bg-brand-secondary text-brand-ink font-semibold border border-transparent hover:bg-brand-hover active:bg-brand-pressed",
        outline:
          "border border-[var(--color-brand-link)]/65 bg-transparent text-[var(--color-brand-link)] hover:bg-brand-primary/12 hover:border-[var(--color-brand-link)]",
        ghost:
          "bg-transparent text-foreground hover:bg-foreground/10 active:bg-foreground/15",
        destructive:
          "bg-danger-fg text-white font-semibold border border-transparent hover:bg-[#991b1b] active:bg-[#7f1d1d]",
        link: "bg-transparent text-[var(--color-brand-link)] underline-offset-4 hover:underline",
      },
      size: {
        sm: "min-h-10 px-4 text-sm",
        md: "min-h-11 px-5 text-base",
        lg: "min-h-12 px-6 text-base",
        icon: "size-11 p-0",
      },
      shape: {
        pill: "rounded-[var(--radius-pill)]",
        rounded: "rounded-[var(--radius-xs)]",
      },
    },
    compoundVariants: [
      {
        variant: "link",
        className: "min-h-0 h-auto px-0 py-0 rounded-none shadow-none",
      },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
      shape: "pill",
    },
  },
);

export interface ButtonProps
  extends
    ComponentPropsWithoutRef<"button">,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  loadingLabel?: string;
}

/**
 * Accessible action trigger supporting MASAR luxury gold, outline, ghost and status variants.
 */
export function Button({
  variant,
  size,
  shape,
  type = "button",
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size, shape }), className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2
            aria-hidden="true"
            className="size-4 shrink-0 motion-safe:animate-spin"
          />
          {loadingLabel ? (
            <span className={size === "icon" ? "sr-only" : undefined}>
              {loadingLabel}
            </span>
          ) : (
            children
          )}
        </>
      ) : (
        children
      )}
    </button>
  );
}
