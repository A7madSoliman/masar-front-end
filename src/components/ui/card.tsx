import type { ComponentPropsWithoutRef } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const cardVariants = cva("rounded-[var(--radius-lg)] border", {
  variants: {
    surface: {
      dark: "surface-dark bg-surface text-foreground border-border-gold shadow-[var(--shadow-sm)]",
      elevated:
        "surface-dark bg-surface-elevated text-foreground border-border-gold shadow-[var(--shadow-gold-glow)]",
      light:
        "surface-light bg-surface-light text-foreground border-border shadow-[var(--shadow-card)]",
      ivory:
        "surface-ivory bg-surface-ivory text-foreground border-brand-secondary/35 shadow-[var(--shadow-card)]",
    },
    padding: {
      none: "p-0",
      sm: "p-4 sm:p-5",
      md: "p-6 sm:p-8",
    },
  },
  defaultVariants: {
    surface: "dark",
    padding: "md",
  },
});

export interface CardProps
  extends ComponentPropsWithoutRef<"div">, VariantProps<typeof cardVariants> {}

/**
 * Container surface supporting obsidian dark, elevated, light and corporate ivory modes.
 */
export function Card({ surface, padding, className, ...props }: CardProps) {
  return (
    <div
      className={cn(cardVariants({ surface, padding }), className)}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("flex flex-col gap-1.5 text-start", className)}
      {...props}
    />
  );
}

export interface CardTitleProps extends ComponentPropsWithoutRef<"h2"> {
  as?: "h1" | "h2" | "h3" | "h4";
}

export function CardTitle({
  as: Heading = "h2",
  className,
  ...props
}: CardTitleProps) {
  return (
    <Heading
      className={cn(
        "masar-heading-sm text-foreground-strong tracking-tight",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      className={cn("text-sm leading-relaxed text-foreground-muted", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("pt-4", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-3 pt-6", className)}
      {...props}
    />
  );
}
