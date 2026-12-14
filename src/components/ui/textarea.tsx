import type { ComponentPropsWithoutRef } from "react";
import type { VariantProps } from "class-variance-authority";
import { fieldControlVariants } from "@/components/ui/field-control";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends
    ComponentPropsWithoutRef<"textarea">,
    Omit<VariantProps<typeof fieldControlVariants>, "shape"> {}

/**
 * Multi-line text input sharing surface, border, focus and error tokens with Input.
 */
export function Textarea({
  surface,
  error,
  className,
  rows = 4,
  ...props
}: TextareaProps) {
  const isError = Boolean(error);

  return (
    <textarea
      rows={rows}
      {...props}
      aria-invalid={isError || props["aria-invalid"] || undefined}
      className={cn(
        fieldControlVariants({ surface, shape: "rounded", error: isError }),
        "min-h-28 resize-y px-4 py-3",
        className,
      )}
    />
  );
}
