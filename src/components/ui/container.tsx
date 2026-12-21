import type { ComponentPropsWithoutRef } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const containerVariants = cva("mx-auto w-full px-4 sm:px-6 lg:px-8", {
  variants: {
    size: {
      narrow: "max-w-3xl",
      default: "max-w-[var(--site-container-max)]",
      wide: "max-w-[90rem]",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

export interface ContainerProps
  extends
    ComponentPropsWithoutRef<"div">,
    VariantProps<typeof containerVariants> {
  as?: "div" | "section" | "article" | "header" | "footer" | "main";
}

/**
 * Centers page content within the approved responsive max-width and inline gutters.
 */
export function Container({
  as: Component = "div",
  size,
  className,
  ...props
}: ContainerProps) {
  return (
    <Component
      className={cn(containerVariants({ size }), className)}
      {...props}
    />
  );
}
