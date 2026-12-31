"use client";

import { useSyncExternalStore } from "react";
import { LogOut, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import type { ActiveAuthHint, AuthHint } from "@/lib/auth/auth-hint";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

const subscribeHydrated = () => () => {};

function DesktopAuthSkeletonPills({
  variant,
  markItems = true,
}: {
  variant: ActiveAuthHint;
  markItems?: boolean;
}) {
  const itemAttr = markItems ? "" : undefined;
  return (
    <>
      {variant === "corporate" ? (
        <Skeleton
          data-auth-skeleton-item={itemAttr}
          className="h-10 w-[7.5rem] rounded-[var(--radius-pill)]"
        />
      ) : null}
      <Skeleton
        data-auth-skeleton-item={itemAttr}
        className="h-10 w-[5.5rem] rounded-[var(--radius-pill)]"
      />
      <Skeleton
        data-auth-skeleton-item={itemAttr}
        className="size-9 rounded-[var(--radius-pill)]"
      />
    </>
  );
}

export interface HeaderAuthControlsProps {
  loginLabel: string;
  accountLabel: string;
  dashboardLabel: string;
  signOutLabel: string;
  signOutFailedLabel?: string;
}

export function HeaderAuthControls({
  loginLabel,
  accountLabel,
  dashboardLabel,
  signOutLabel,
  signOutFailedLabel = "Could not sign out. Please try again.",
}: HeaderAuthControlsProps) {
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );
  const session = useOptionalAuthSession();

  // Keep a missing provider in a safe neutral loading fallback.
  if (!session) {
    return (
      <span
        className="hidden items-center sm:inline-flex"
        data-header-auth-loading=""
        aria-hidden="true"
      >
        <Skeleton
          data-auth-skeleton-item=""
          className="h-10 w-24 rounded-[var(--radius-pill)]"
        />
      </span>
    );
  }

  const status = session.status;
  const authHint: AuthHint = session.authHint ?? "none";

  // Pre-hydration: emit static CSS-controlled slots keyed on html[data-auth-hint]
  // so guests paint the login link directly and returning signed-in visitors
  // paint matched personal (2) or corporate (3) skeletons with zero flash.
  if (!hydrated && (status === "loading" || status === "error")) {
    return (
      <>
        <span data-header-auth-guest="">
          <Link
            href="/login"
            className={cn(
              buttonVariants({ variant: "primary", size: "sm" }),
              "hidden sm:inline-flex",
            )}
          >
            {loginLabel}
          </Link>
        </span>
        <span
          data-header-auth-preload-shell=""
          data-header-auth-loading=""
          aria-hidden="true"
          className="items-center"
        >
          <span
            data-header-auth-preload="personal"
            className="items-center gap-2"
          >
            <DesktopAuthSkeletonPills variant="personal" markItems={false} />
          </span>
          <span
            data-header-auth-preload="corporate"
            className="items-center gap-2"
          >
            <DesktopAuthSkeletonPills variant="corporate" markItems={false} />
          </span>
        </span>
      </>
    );
  }

  // Post-hydration loading/error: guests see the login link directly without a
  // skeleton; returning signed-in visitors see matched sized skeletons and zero
  // login link in the DOM.
  if (status === "loading" || status === "error") {
    if (authHint === "none") {
      return (
        <Link
          href="/login"
          className={cn(
            buttonVariants({ variant: "primary", size: "sm" }),
            "hidden sm:inline-flex",
          )}
        >
          {loginLabel}
        </Link>
      );
    }

    return (
      <span
        className="hidden items-center gap-2 sm:inline-flex"
        data-header-auth-loading=""
        data-auth-hint-skeleton={authHint}
        aria-hidden="true"
      >
        <DesktopAuthSkeletonPills variant={authHint} />
      </span>
    );
  }

  if (!session.user) {
    return (
      <Link
        href="/login"
        className={cn(
          buttonVariants({ variant: "primary", size: "sm" }),
          "hidden sm:inline-flex",
        )}
      >
        {loginLabel}
      </Link>
    );
  }

  return (
    <div
      data-header-auth-controls
      className="relative hidden items-center gap-2 sm:inline-flex"
    >
      {session.hasCorporateAccess ? (
        <Link
          href="/dashboard"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {dashboardLabel}
        </Link>
      ) : null}
      <Link
        href="/account"
        className={buttonVariants({ variant: "primary", size: "sm" })}
      >
        {accountLabel}
      </Link>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        data-header-sign-out
        aria-label={signOutLabel}
        onClick={() => void session.signOut()}
        className="size-9 text-white/80 hover:bg-white/10 hover:text-white"
      >
        <LogOut aria-hidden="true" className="size-4 rtl:-scale-x-100" />
      </Button>
      {session.signOutError ? (
        <div
          role="alert"
          data-header-sign-out-error
          className="absolute end-0 top-full z-50 mt-2 flex max-w-xs items-center gap-2 rounded-[var(--radius-sm)] border border-danger-dark-border bg-danger-dark-bg px-3 py-2 text-xs text-danger-dark-fg shadow-[var(--shadow-md)]"
        >
          <span className="min-w-0 flex-1">{signOutFailedLabel}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => session.clearSignOutError?.()}
            className="shrink-0 rounded p-0.5 text-danger-dark-fg/80 hover:text-danger-dark-fg"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
