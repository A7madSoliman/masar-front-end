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
        "inline-flex items-center gap-1 font-sans text-sm leading-[1.4] font-medium text-foreground text-start",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {required ? (
        <span aria-hidden="true" className="text-brand-link">
          *
        </span>
      ) : null}
    </label>
  );
}
