"use client";

import { LogOut } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface HeaderAuthControlsProps {
  loginLabel: string;
  accountLabel: string;
  dashboardLabel: string;
  signOutLabel: string;
}

export function HeaderAuthControls({
  loginLabel,
  accountLabel,
  dashboardLabel,
  signOutLabel,
}: HeaderAuthControlsProps) {
  const session = useOptionalAuthSession();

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
      className="hidden items-center gap-2 sm:inline-flex"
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
    </div>
  );
}
