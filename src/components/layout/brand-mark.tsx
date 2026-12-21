import { cn } from "@/lib/utils";

export interface BrandMarkProps {
  brand: string;
  className?: string;
  variant?: "inline" | "header" | "emblem";
}

/**
 * Minimal geometric monogram paired with the localized MASAR typographic wordmark.
 * The emblem variant matches the centered auth card / verification emblem lockup.
 */
export function BrandMark({
  brand,
  className,
  variant = "inline",
}: BrandMarkProps) {
  const emblem = variant === "emblem";
  const header = variant === "header";
  return (
    <span
      data-auth-logo={emblem ? "" : undefined}
      className={cn(
        emblem
          ? "inline-flex h-9 w-16 shrink-0 items-center justify-center gap-0.5 sm:h-[54px] sm:w-24 sm:gap-1.5"
          : header
            ? "inline-flex items-center gap-2"
            : "inline-flex items-center gap-3",
        className,
      )}
    >
      <svg
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(
          "shrink-0",
          emblem
            ? "size-[22px] sm:size-[34px]"
            : header
              ? "size-9 xl:size-[38px]"
              : "size-9",
        )}
      >
        <rect width="64" height="64" rx="16" fill="#0E0E0E" />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          stroke="#DBB882"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
        <path
          d="M16 46V19.5C16 18.6716 16.6716 18 17.5 18H21.2C21.8256 18 22.391 18.3709 22.6396 18.9449L32 40.58L41.3604 18.9449C41.609 18.3709 42.1744 18 42.8 18H46.5C47.3284 18 48 18.6716 48 19.5V46H43V26.2L34.25 45.6C33.99 46.17 33.42 46.5 32.8 46.5H31.2C30.58 46.5 30.01 46.17 29.75 45.6L21 26.2V46H16Z"
          fill="url(#masar-brand-gold)"
        />
        <defs>
          <linearGradient
            id="masar-brand-gold"
            x1="16"
            y1="18"
            x2="48"
            y2="46"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#BF904E" />
            <stop offset="0.52" stopColor="#F6E1B9" />
            <stop offset="1" stopColor="#C39553" />
          </linearGradient>
        </defs>
      </svg>
      <span
        className={cn(
          "font-display font-semibold",
          emblem
            ? "text-brand-gradient text-[11px] leading-none tracking-normal sm:text-[17px] sm:tracking-[0.03em]"
            : header
              ? "text-lg font-semibold tracking-wide text-brand-primary"
              : "text-lg tracking-wide text-brand-primary sm:text-xl",
        )}
      >
        {brand}
      </span>
    </span>
  );
}
