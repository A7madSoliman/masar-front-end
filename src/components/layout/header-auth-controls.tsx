"use client";

import { LogOut, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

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
  const session = useOptionalAuthSession();
  const status = session?.status ?? "loading";

  // Keep the auth slot visually neutral until the session resolves (or while
  // a transient /auth/me failure is being retried) so a signed-in visitor
  // never sees a transient "Sign in" link.
  if (status === "loading" || status === "error") {
    return (
      <span
        className="hidden items-center sm:inline-flex"
        data-header-auth-loading
        aria-hidden="true"
      >
        <Skeleton className="h-9 w-24 rounded-[var(--radius-pill)]" />
      </span>
    );
  }

  if (!session?.user) {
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
