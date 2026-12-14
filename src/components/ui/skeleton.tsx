import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Space-reserving loading placeholder that remains static when reduced motion is preferred.
 */
export function Skeleton({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "masar-skeleton-shimmer rounded-[var(--radius-xs)] bg-foreground/10",
        className,
      )}
      {...props}
    />
  );
}
