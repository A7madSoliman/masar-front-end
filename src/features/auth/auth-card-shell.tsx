import type { ReactNode, Ref } from "react";
import { BrandMark } from "@/components/layout/brand-mark";
import { buttonVariants } from "@/components/ui/button";
import { getFieldA11yProps } from "@/components/ui/form-field";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import type { AuthLabels } from "./simulation";

const formHeading =
  "text-[clamp(21.5px,5.9vw,24px)] leading-[1.5] font-medium tracking-[-0.03em] text-black min-[400px]:text-[24px] sm:text-[32px] sm:leading-10 sm:font-bold sm:tracking-normal";
const statusHeading =
  "text-2xl leading-9 font-medium text-black sm:text-[32px] sm:leading-10 sm:font-bold";

const authLabelLayout =
  "[&>label]:inline-flex [&>label]:items-center [&>label]:font-normal [&>label]:text-base [&>label]:leading-8 [&>label]:text-black sm:[&>label]:font-medium sm:[&>label]:text-xl sm:[&>label]:leading-8 [&>label>span]:block [&>label>span]:[text-box-trim:trim-both] [&>label>span]:[text-box-edge:cap_alphabetic]";
const authControlLayout =
  "h-10 min-h-0 rounded-[100px] border-transparent bg-[#f4f6fa] px-3.5 py-0 text-base leading-5 text-[#191c1d] placeholder:text-[#868b89] hover:border-transparent focus:border-transparent rtl:text-right sm:h-[54px]";

export function authFieldProps(id: string, label: string, error?: string) {
  return {
    id,
    label,
    surface: "light" as const,
    error,
    className: cn("gap-4", authLabelLayout),
  };
}

export function authControlProps(
  id: string,
  { error, password = false }: { error?: string; password?: boolean } = {},
) {
  return {
    ...getFieldA11yProps(id, { error }),
    required: true,
    "aria-required": true as const,
    surface: "light" as const,
    shape: "pill" as const,
    error: Boolean(error),
    className: cn(
      authControlLayout,
      password && "pe-12",
      error && "border-danger-fg focus:border-danger-fg",
    ),
  };
}

/**
 * Shared obsidian authentication canvas with the warm radial glow behind the card.
 */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative isolate overflow-hidden bg-black px-4 pt-10 pb-10 sm:pt-16 sm:pb-[118px]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[77px] -z-10 h-[1295px] w-[1112px] -translate-x-1/2 sm:top-[-400px] sm:h-[1794px] sm:w-[2096px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(255,222,172,0.26) 0%, rgba(255,222,172,0.12) 30%, rgba(255,222,172,0.03) 56%, transparent 72%)",
        }}
      />
      {children}
    </main>
  );
}

export interface AuthCardShellProps {
  brand: string;
  emblem?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  variant?: "form" | "status";
  headingClassName?: string;
  subtitleClassName?: string;
  cardClassName?: string;
  contentClassName?: string;
  headerClassName?: string;
  footer?: ReactNode;
  children?: ReactNode;
}

/**
 * Shared white authentication card with emblem header, responsive geometry and field slots.
 */
export function AuthCardShell({
  brand,
  emblem,
  title,
  subtitle,
  headingRef,
  variant = "form",
  headingClassName,
  subtitleClassName,
  cardClassName,
  contentClassName,
  headerClassName,
  footer,
  children,
}: AuthCardShellProps) {
  const status = variant === "status";
  return (
    <section className="mx-auto flex w-full max-w-[368px] flex-col items-center sm:max-w-[700px]">
      <div
        data-auth-card
        className={cn(
          "surface-light flex w-full flex-col items-center gap-2 rounded-[20px] bg-white px-4 py-6 text-center text-[#191c1d] sm:gap-8 sm:rounded-[16px] sm:border-[0.5px] sm:border-solid sm:border-[#d9d9d9] sm:px-6 sm:py-10 sm:shadow-[0_2px_7.5px_rgba(0,0,0,0.05)]",
          cardClassName,
        )}
      >
        <div
          className={cn(
            "flex w-full flex-col items-center",
            status ? "gap-4 sm:gap-6" : "gap-6 sm:gap-4",
            contentClassName,
          )}
        >
          <header
            className={cn(
              "flex flex-col items-center gap-4 sm:gap-6",
              headerClassName,
            )}
          >
            {emblem ?? <BrandMark variant="emblem" brand={brand} />}
            <div
              className={cn(
                "flex flex-col items-center",
                status ? "gap-3 sm:gap-4" : "gap-5 sm:gap-6",
              )}
            >
              <h1
                ref={headingRef}
                tabIndex={-1}
                className={cn(
                  "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]",
                  headingClassName ?? (status ? statusHeading : formHeading),
                )}
              >
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={cn(
                    "max-w-[308px] text-base leading-6 text-[#868b89] sm:max-w-[504px] sm:text-lg sm:leading-7",
                    !status &&
                      "[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]",
                    subtitleClassName,
                  )}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
          </header>
          {children}
        </div>
        {footer}
      </div>
    </section>
  );
}

export function AuthCardPrompt({ children }: { children: ReactNode }) {
  return (
    <p className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-base leading-[25px] tracking-[0.005em] text-[#868b89]">
      {children}
    </p>
  );
}

export function AuthSuccessActions({
  labels,
}: {
  labels: Pick<AuthLabels, "booking" | "home">;
}) {
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <Link
        href="/booking"
        className={buttonVariants({
          variant: "secondary",
          size: "lg",
          className:
            "h-12 min-h-12 w-full rounded-[24px] px-5 text-lg font-medium text-white hover:text-white active:text-white",
        })}
      >
        {labels.booking}
      </Link>
      <Link
        href="/"
        className="text-base font-bold text-brand-secondary hover:underline"
      >
        {labels.home}
      </Link>
    </div>
  );
}
