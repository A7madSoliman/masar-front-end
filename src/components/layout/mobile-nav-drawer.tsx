"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import type { NavLinkItem } from "@/components/layout/nav-config";
import { SiteNavLinks } from "@/components/layout/site-nav-links";
import { buttonVariants } from "@/components/ui/button";
import styles from "./site-header.module.css";
import { LanguageSwitcher } from "./language-switcher";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface MobileNavDrawerProps {
  items: ReadonlyArray<NavLinkItem>;
  navLabel: string;
  openMenuLabel: string;
  closeMenuLabel: string;
  loginLabel: string;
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
  bookNowLabel,
  languageLabel,
}: MobileNavDrawerProps) {
  const home = usePathname() === "/";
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
          home
            ? "-me-2.5 border-transparent bg-transparent text-white"
            : "border-border-gold bg-surface/90 text-brand-primary",
        )}
      >
        {open ? (
          <X aria-hidden="true" className="size-5" />
        ) : home ? (
          <span className={styles.menu} aria-hidden="true" />
        ) : (
          <Menu aria-hidden="true" className="size-5" />
        )}
      </button>

      {open ? (
        <div
          id={drawerId}
          className={cn(
            home && "max-h-[calc(100dvh-4rem)] overflow-y-auto",
            "surface-dark absolute inset-x-0 top-full z-50 border-b border-border-gold bg-surface px-4 py-5 shadow-[var(--shadow-gold-glow)] sm:px-6",
          )}
        >
          <div className="mx-auto max-w-[86rem] space-y-4">
            {home && <LanguageSwitcher label={languageLabel} />}
            <SiteNavLinks
              items={items}
              navLabel={navLabel}
              orientation="vertical"
              onNavigate={closeDrawer}
            />
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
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
