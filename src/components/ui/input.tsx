import type { ComponentPropsWithoutRef, ReactNode } from "react";
import type { VariantProps } from "class-variance-authority";
import { fieldControlVariants } from "@/components/ui/field-control";
import { cn } from "@/lib/utils";

export interface InputProps
  extends
    Omit<ComponentPropsWithoutRef<"input">, "size">,
    VariantProps<typeof fieldControlVariants> {
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

/**
 * Accessible text input supporting light field and obsidian dark surfaces, adornments and error state.
 */
export function Input({
  surface,
  shape,
  error,
  startAdornment,
  endAdornment,
  className,
  type = "text",
  ...props
}: InputProps) {
  const isError = Boolean(error);
  const inputElement = (
    <input
      type={type}
      {...props}
      aria-invalid={isError || props["aria-invalid"] || undefined}
      className={cn(
        fieldControlVariants({ surface, shape, error: isError }),
        "min-h-12 px-4 py-3",
        startAdornment && "ps-11",
        endAdornment && "pe-11",
        className,
      )}
    />
  );

  if (!startAdornment && !endAdornment) {
    return inputElement;
  }

  return (
    <div className="relative flex w-full items-center">
      {startAdornment ? (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute start-3.5 inline-flex items-center",
            surface === "dark" ? "text-foreground-muted" : "text-[#5b5f62]",
          )}
        >
          {startAdornment}
        </span>
      ) : null}
      {inputElement}
      {endAdornment ? (
        <span
          className={cn(
            "absolute end-3.5 inline-flex items-center",
            surface === "dark" ? "text-foreground-muted" : "text-[#5b5f62]",
          )}
        >
          {endAdornment}
        </span>
      ) : null}
    </div>
  );
}
