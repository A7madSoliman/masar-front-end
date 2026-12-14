import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "type" | "id"
> {
  id: string;
  label: ReactNode;
  error?: boolean;
}

/**
 * Native checkbox paired with an explicit label and 44px minimum touch target.
 */
export function Checkbox({
  id,
  label,
  error = false,
  disabled,
  className,
  ...props
}: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-11 items-center gap-3 text-start",
        disabled && "opacity-60",
      )}
    >
      <input
        id={id}
        type="checkbox"
        disabled={disabled}
        {...props}
        aria-invalid={error || props["aria-invalid"] || undefined}
        className={cn(
          "size-5 shrink-0 cursor-pointer rounded-[var(--radius-2xs)] border border-border-strong accent-[var(--color-brand-secondary)]",
          "disabled:cursor-not-allowed",
          error &&
            "ring-2 ring-(--masar-error-ring) forced-colors:outline-dashed forced-colors:focus-visible:outline-solid",
          className,
        )}
      />
      <span
        className={cn(
          "masar-body cursor-pointer select-none text-foreground",
          disabled && "cursor-not-allowed",
        )}
      >
        {label}
      </span>
    </label>
  );
}
