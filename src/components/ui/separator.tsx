import type { ComponentPropsWithoutRef } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const separatorVariants = cva("shrink-0", {
  variants: {
    orientation: {
      horizontal: "h-px w-full",
      vertical: "h-full w-px",
    },
    tone: {
      default: "bg-border",
      gold: "bg-border-gold",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
    tone: "default",
  },
});

export interface SeparatorProps
  extends
    ComponentPropsWithoutRef<"div">,
    VariantProps<typeof separatorVariants> {
  decorative?: boolean;
}

/**
 * Visual or semantic divider aligned with the MASAR surface and gold hairline tokens.
 */
export function Separator({
  orientation = "horizontal",
  tone = "default",
  decorative = true,
  className,
  ...props
}: SeparatorProps) {
  return (
    <div
      role={decorative ? undefined : "separator"}
      aria-hidden={decorative ? true : undefined}
      aria-orientation={decorative ? undefined : (orientation ?? "horizontal")}
      className={cn(separatorVariants({ orientation, tone }), className)}
      {...props}
    />
  );
}
