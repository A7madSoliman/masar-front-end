import type { ReactNode, Ref } from "react";
import { BrandMark } from "@/components/layout/brand-mark";
import { buttonVariants } from "@/components/ui/button";
import { getFieldA11yProps } from "@/components/ui/form-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import type { AuthLabels } from "./simulation";

const formHeading =
  "text-[22px] leading-[30px] font-semibold tracking-[-0.02em] text-black sm:text-[26px] sm:leading-[34px] sm:font-bold sm:tracking-normal";
const statusHeading =
  "text-[22px] leading-[30px] font-semibold text-black sm:text-[26px] sm:leading-[34px] sm:font-bold";

const authLabelLayout =
  "[&>label]:inline-flex [&>label]:items-center [&>label]:text-sm [&>label]:leading-[1.5] [&>label]:font-medium [&>label]:text-black";
const authControlLayout =
  "h-10 min-h-0 rounded-[100px] border-transparent bg-[#f4f6fa] px-3.5 py-0 text-base leading-5 text-[#191c1d] placeholder:text-[#868b89] hover:border-transparent focus:border-transparent rtl:text-right sm:h-[42px]";

export function authFieldProps(id: string, label: string, error?: string) {
  return {
    id,
    label,
    surface: "light" as const,
    error,
    className: authLabelLayout,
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
      className="relative isolate overflow-hidden bg-black px-4 pt-5 pb-8 sm:px-6 sm:pt-4 sm:pb-12"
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
    <section className="mx-auto flex w-full max-w-[368px] flex-col items-center sm:max-w-[520px]">
      <div
        data-auth-card
        className={cn(
          "surface-light flex w-full flex-col items-center gap-3 rounded-[20px] bg-white px-4 py-5 text-center text-[#191c1d] sm:gap-5 sm:rounded-[16px] sm:border-[0.5px] sm:border-solid sm:border-[#d9d9d9] sm:px-8 sm:py-7 sm:shadow-[0_2px_7.5px_rgba(0,0,0,0.05)]",
          cardClassName,
        )}
      >
        <div
          className={cn(
            "flex w-full flex-col items-center",
            status ? "gap-4 sm:gap-5" : "gap-4 sm:gap-5",
            contentClassName,
          )}
        >
          <header
            className={cn(
              "flex flex-col items-center gap-3 sm:gap-4",
              headerClassName,
            )}
          >
            {emblem ?? <BrandMark variant="emblem" brand={brand} />}
            <div
              className={cn(
                "flex flex-col items-center",
                status ? "gap-2 sm:gap-2.5" : "gap-2 sm:gap-2.5",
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
                    "max-w-[300px] text-sm leading-5 text-[#868b89] sm:max-w-[440px] sm:text-[15px] sm:leading-[22px]",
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

/**
 * Neutral auth-card placeholder shown while the Single Identity session is
 * being resolved, preventing interactive forms or sign-in actions from
 * flashing to already-authenticated visitors.
 */
export function AuthSessionLoading({ message }: { message: string }) {
  return (
    <div
      data-auth-session-loading
      role="status"
      aria-busy="true"
      className="flex w-full flex-col items-center gap-3 sm:gap-4"
    >
      <Skeleton className="h-11 w-full rounded-[22px]" />
      <Skeleton className="h-11 w-full rounded-[22px]" />
      <Skeleton className="h-4 w-2/3 rounded-full" />
      <p className="text-sm leading-5 text-[#868b89] sm:text-[15px] sm:leading-[22px]">
        {message}
      </p>
    </div>
  );
}

/**
 * Neutral retry state shown when a transient `/auth/me` failure prevents the
 * session from resolving. Never exposes the signed-out auth form while the
 * visitor's real session state is still unknown.
 */
export function AuthSessionUnavailable({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div
      data-auth-session-error
      role="alert"
      className="flex w-full flex-col items-center gap-3 sm:gap-4"
    >
      <p className="max-w-[360px] text-sm leading-5 text-[#5a5a5a] sm:text-[15px] sm:leading-[22px]">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className={buttonVariants({
          variant: "secondary",
          size: "lg",
          className:
            "h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-medium text-white hover:text-white active:text-white",
        })}
      >
        {retryLabel}
      </button>
    </div>
  );
}

export function AuthCardPrompt({ children }: { children: ReactNode }) {
  return (
    <p className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic] text-sm leading-5 tracking-[0.005em] text-[#868b89] sm:text-[15px] sm:leading-[22px]">
      {children}
    </p>
  );
}

export function AuthSuccessActions({
  labels,
  hasCorporateAccess = false,
}: {
  labels: Pick<AuthLabels, "booking" | "home" | "account" | "dashboard">;
  hasCorporateAccess?: boolean;
}) {
  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <Link
        href="/booking"
        className={buttonVariants({
          variant: "secondary",
          size: "lg",
          className:
            "h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-medium text-white hover:text-white active:text-white",
        })}
      >
        {labels.booking}
      </Link>
      <Link
        href="/account"
        className={buttonVariants({
          variant: "outline",
          size: "lg",
          className:
            "h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-semibold",
        })}
      >
        {labels.account}
      </Link>
      {hasCorporateAccess ? (
        <Link
          href="/dashboard"
          className={buttonVariants({
            variant: "outline",
            size: "lg",
            className:
              "h-11 min-h-11 w-full rounded-[22px] px-5 text-base font-semibold",
          })}
        >
          {labels.dashboard}
        </Link>
      ) : null}
      <Link
        href="/"
        className="text-sm font-bold text-brand-secondary hover:underline sm:text-[15px]"
      >
        {labels.home}
      </Link>
    </div>
  );
}
