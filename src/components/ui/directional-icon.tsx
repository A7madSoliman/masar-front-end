import type { ComponentType, SVGProps } from "react";
import { cn } from "@/lib/utils";

export interface DirectionalIconProps extends Omit<
  SVGProps<SVGSVGElement>,
  "children"
> {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  flipInRtl?: boolean;
  label?: string;
}

/**
 * Renders directional UI icons that automatically mirror in RTL locales unless disabled.
 */
export function DirectionalIcon({
  icon: Icon,
  flipInRtl = true,
  label,
  className,
  ...props
}: DirectionalIconProps) {
  return (
    <Icon
      className={cn("shrink-0", flipInRtl && "rtl:rotate-180", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...props}
    />
  );
}
