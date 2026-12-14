import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export interface LabelProps extends ComponentPropsWithoutRef<"label"> {
  required?: boolean;
}

/**
 * Accessible form label with optional visual required indicator.
 */
export function Label({
  required = false,
  className,
  children,
  ...props
}: LabelProps) {
  return (
    <label
      className={cn(
        "masar-label inline-flex items-center gap-1 text-foreground text-start",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {required ? (
        <span aria-hidden="true" className="text-brand-secondary">
          *
        </span>
      ) : null}
    </label>
  );
}
