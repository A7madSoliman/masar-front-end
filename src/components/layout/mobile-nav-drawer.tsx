"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import type { NavLinkItem } from "@/components/layout/nav-config";
import { SiteNavLinks } from "@/components/layout/site-nav-links";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import type { AuthHint } from "@/lib/auth/auth-hint";
import styles from "./site-header.module.css";
import { LanguageSwitcher } from "./language-switcher";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface MobileNavDrawerProps {
  items: ReadonlyArray<NavLinkItem>;
  navLabel: string;
  openMenuLabel: string;
  closeMenuLabel: string;
  loginLabel: string;
  accountLabel: string;
  dashboardLabel: string;
  signOutLabel: string;
  signOutFailedLabel?: string;
  bookNowLabel: string;
  languageLabel: string;
}

/**
 * Accessible narrow-viewport navigation drawer with Escape dismissal and focus return.
 */
export function MobileNavDrawer({
  items,
  navLabel,
  openMenuLabel,
  closeMenuLabel,
  loginLabel,
  accountLabel,
  dashboardLabel,
  signOutLabel,
  signOutFailedLabel = "Could not sign out. Please try again.",
  bookNowLabel,
  languageLabel,
}: MobileNavDrawerProps) {
  const session = useOptionalAuthSession();
  const status = session?.status ?? "loading";
  const authHint: AuthHint = session?.authHint ?? "none";
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function closeDrawer() {
    setOpen(false);
  }

  return (
    <div className="xl:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={drawerId}
        aria-label={open ? closeMenuLabel : openMenuLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          buttonVariants({
            variant: "outline",
            size: "icon",
            shape: "rounded",
          }),
          "-me-2.5 border-transparent bg-transparent text-white",
        )}
      >
        {open ? (
          <X aria-hidden="true" className="size-5" />
        ) : (
          <span className={styles.menu} aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          id={drawerId}
          className="surface-dark absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-var(--site-header-height))] overflow-y-auto border-b border-border-gold bg-surface px-4 py-5 shadow-[var(--shadow-gold-glow)] sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-[var(--site-container-max)] space-y-4">
            <LanguageSwitcher label={languageLabel} />
            <SiteNavLinks
              items={items}
              navLabel={navLabel}
              orientation="vertical"
              onNavigate={closeDrawer}
            />
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              {!session ? (
                <span
                  className="flex flex-1"
                  data-header-auth-loading=""
                  aria-hidden="true"
                >
                  <Skeleton
                    data-auth-skeleton-item=""
                    className="h-11 w-full rounded-[var(--radius-pill)]"
                  />
                </span>
              ) : status === "loading" || status === "error" ? (
                authHint === "none" ? (
                  <Link
                    href="/login"
                    onClick={closeDrawer}
                    className={cn(
                      buttonVariants({ variant: "primary", size: "md" }),
                      "flex-1",
                    )}
                  >
                    {loginLabel}
                  </Link>
                ) : (
                  <span
                    className={cn(
                      "flex items-center gap-3",
                      authHint === "corporate"
                        ? "flex-[3_1_14rem] flex-wrap"
                        : "flex-[2_1_0%]",
                    )}
                    data-header-auth-loading=""
                    data-auth-hint-skeleton={authHint}
                    aria-hidden="true"
                  >
                    <Skeleton
                      data-auth-skeleton-item=""
                      className={cn(
                        "h-11 flex-1 rounded-[var(--radius-pill)]",
                        authHint === "corporate" && "min-w-24",
                      )}
                    />
                    {authHint === "corporate" ? (
                      <Skeleton
                        data-auth-skeleton-item=""
                        className="h-11 min-w-24 flex-1 rounded-[var(--radius-pill)]"
                      />
                    ) : null}
                    <Skeleton
                      data-auth-skeleton-item=""
                      className={cn(
                        "h-11 flex-1 rounded-[var(--radius-pill)]",
                        authHint === "corporate" && "min-w-24",
                      )}
                    />
                  </span>
                )
              ) : session.user ? (
                <>
                  <Link
                    href="/account"
                    onClick={closeDrawer}
                    className={cn(
                      buttonVariants({ variant: "primary", size: "md" }),
                      "flex-1",
                    )}
                  >
                    {accountLabel}
                  </Link>
                  {session.hasCorporateAccess ? (
                    <Link
                      href="/dashboard"
                      onClick={closeDrawer}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "md" }),
                        "flex-1",
                      )}
                    >
                      {dashboardLabel}
                    </Link>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={async () => {
                      const ok = await session.signOut();
                      if (ok) {
                        closeDrawer();
                      }
                    }}
                    className="flex-1"
                  >
                    {signOutLabel}
                  </Button>
                  {session.signOutError ? (
                    <div
                      role="alert"
                      data-mobile-sign-out-error
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] border border-danger-dark-border bg-danger-dark-bg px-3 py-2 text-xs text-danger-dark-fg"
                    >
                      <span className="min-w-0 flex-1">
                        {signOutFailedLabel}
                      </span>
                      <button
                        type="button"
                        aria-label={closeMenuLabel}
                        onClick={() => session.clearSignOutError?.()}
                        className="shrink-0 rounded p-0.5 text-danger-dark-fg/80 hover:text-danger-dark-fg"
                      >
                        <X aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                  ) : null}
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={closeDrawer}
                  className={cn(
                    buttonVariants({ variant: "primary", size: "md" }),
                    "flex-1",
                  )}
                >
                  {loginLabel}
                </Link>
              )}
              <Link
                href="/booking"
                onClick={closeDrawer}
                className={cn(
                  buttonVariants({ variant: "outline", size: "md" }),
                  "flex-1",
                )}
              >
                {bookNowLabel}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
