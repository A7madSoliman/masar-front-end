"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import type { NavLinkItem } from "@/components/layout/nav-config";
import { SiteNavLinks } from "@/components/layout/site-nav-links";
import { Button, buttonVariants } from "@/components/ui/button";
import { useOptionalAuthSession } from "@/features/auth/session-context";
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
  bookNowLabel,
  languageLabel,
}: MobileNavDrawerProps) {
  const session = useOptionalAuthSession();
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
              {session?.user ? (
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
                    onClick={() => {
                      closeDrawer();
                      void session.signOut();
                    }}
                    className="flex-1"
                  >
                    {signOutLabel}
                  </Button>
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
