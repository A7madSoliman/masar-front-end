"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import {
  Building2,
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { WorkspaceDrawer } from "@/components/layout/workspace-drawer";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import { clearBookingHandoff } from "@/features/booking";
import { AuthSessionUnavailable } from "@/features/auth/auth-card-shell";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { fillTemplate } from "@/lib/format-workspace";
import {
  AccountProfileProvider,
  useAccountProfile,
} from "./account-profile-context";

type ShellLabels = AppMessages["account"]["shell"];

export interface AccountShellProps {
  brand: string;
  children: ReactNode;
  labels: ShellLabels;
  languageLabel: string;
  signOutFailedLabel?: string;
}

function AccountSidebarContent({
  brand,
  labels,
  onNavigate,
  showBrand = true,
  signOutFailedLabel = "Could not sign out. Please try again.",
}: {
  brand: string;
  labels: ShellLabels;
  onNavigate?: () => void;
  showBrand?: boolean;
  signOutFailedLabel?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useOptionalAuthSession();
  const { profile } = useAccountProfile();
  const overviewActive = pathname === "/account";
  const bookingsActive = pathname === "/account/bookings";
  const profileActive = pathname === "/account/profile";

  const hasCorporateMembership =
    (profile?.memberships.length ?? session?.memberships.length ?? 0) > 0;

  const signOut = async () => {
    const ok = await session?.signOut();
    if (ok === false) {
      return;
    }
    clearBookingHandoff();
    onNavigate?.();
    router.replace("/login");
  };

  const linkClassName = (active: boolean) =>
    cn(
      "flex min-h-11 items-center gap-3 rounded-[var(--radius-xs)] px-3 text-sm font-medium transition-colors",
      active
        ? "bg-brand-secondary text-brand-ink"
        : "text-white/75 hover:bg-white/10 hover:text-white",
    );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {showBrand ? (
        <div className="flex h-16 shrink-0 items-center px-5 lg:h-[76px]">
          <BrandMark brand={brand} variant="header" />
        </div>
      ) : null}

      <nav
        aria-label={labels.navLabel}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3"
      >
        <ul className="space-y-1">
          <li data-account-nav-item="overview">
            <Link
              href="/account"
              onClick={onNavigate}
              data-active={overviewActive ? "true" : undefined}
              aria-current={overviewActive ? "page" : undefined}
              className={linkClassName(overviewActive)}
            >
              <LayoutDashboard
                aria-hidden="true"
                className="size-4.5 shrink-0"
              />
              <span>{labels.overview}</span>
            </Link>
          </li>

          <li data-account-nav-item="bookings">
            <Link
              href="/account/bookings"
              onClick={onNavigate}
              data-active={bookingsActive ? "true" : undefined}
              aria-current={bookingsActive ? "page" : undefined}
              className={linkClassName(bookingsActive)}
            >
              <CalendarCheck aria-hidden="true" className="size-4.5 shrink-0" />
              <span>{labels.bookings}</span>
            </Link>
          </li>

          <li data-account-nav-item="profile">
            <Link
              href="/account/profile"
              onClick={onNavigate}
              data-active={profileActive ? "true" : undefined}
              aria-current={profileActive ? "page" : undefined}
              className={linkClassName(profileActive)}
            >
              <ShieldCheck aria-hidden="true" className="size-4.5 shrink-0" />
              <span>{labels.profile}</span>
            </Link>
          </li>
        </ul>
      </nav>

      <div className="shrink-0 space-y-1 border-t border-white/10 p-4">
        {hasCorporateMembership ? (
          <Link
            href="/dashboard"
            data-account-corporate-link
            onClick={onNavigate}
            className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-xs)] px-3 text-start text-sm font-medium text-workspace-gold-soft transition-colors hover:bg-white/10 hover:text-white"
          >
            <Building2 aria-hidden="true" className="size-4.5 shrink-0" />
            <span>{labels.corporateWorkspace}</span>
          </Link>
        ) : null}

        {session?.signOutError ? (
          <p
            role="alert"
            data-account-sign-out-error
            className="rounded-[var(--radius-xs)] border border-danger-dark-border bg-danger-dark-bg px-3 py-2 text-xs text-danger-dark-fg"
          >
            {signOutFailedLabel}
          </p>
        ) : null}

        <button
          type="button"
          data-account-sign-out
          onClick={() => void signOut()}
          className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-xs)] px-3 text-start text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut
            aria-hidden="true"
            className="size-4.5 shrink-0 rtl:-scale-x-100"
          />
          <span>{labels.signOut}</span>
        </button>
      </div>
    </div>
  );
}

function AccountSessionLoadingShell({
  brand,
  labels,
  error,
}: {
  brand: string;
  labels: ShellLabels;
  error?: { message: string; retryLabel: string; onRetry: () => void };
}) {
  return (
    <div
      data-account-shell
      data-account-auth-loading={error ? undefined : "true"}
      data-account-auth-error={error ? "true" : undefined}
      className="surface-ivory flex min-h-dvh bg-surface-ivory text-foreground"
    >
      <aside className="hidden w-64 shrink-0 border-e border-workspace-gold bg-black lg:sticky lg:top-0 lg:block lg:h-dvh">
        <div className="flex h-16 shrink-0 items-center px-5 lg:h-[76px]">
          <BrandMark brand={brand} variant="header" />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center border-b border-workspace-gold/40 bg-black px-4 text-white lg:h-[76px] lg:px-6">
          <Skeleton className="h-5 w-44 bg-white/15" />
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          aria-busy={error ? undefined : "true"}
          className="flex-1 space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {error ? (
            <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center py-16">
              <AuthSessionUnavailable
                message={error.message}
                retryLabel={error.retryLabel}
                onRetry={error.onRetry}
              />
            </div>
          ) : (
            <>
              <p role="status" className="sr-only">
                {labels.checkingSession}
              </p>
              <Skeleton className="h-8 w-56" />
              <div className="grid gap-3 sm:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton
                    key={index}
                    className="h-[104px] w-full rounded-[16px]"
                  />
                ))}
              </div>
              <Skeleton className="h-64 w-full rounded-[16px]" />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

/**
 * Personal account shell with an obsidian rail, topbar and ivory canvas.
 * Enforces Single Identity authentication via `AuthSessionContext`, redirects
 * unauthenticated visitors cleanly to `/login` with zero fixture flash, and
 * isolates personal controls from corporate role switches.
 */
export function AccountShell(props: AccountShellProps) {
  const session = useOptionalAuthSession();
  const router = useRouter();
  const sessionStatus = session?.status ?? "authenticated";

  useEffect(() => {
    if (sessionStatus === "unauthenticated") {
      router.replace("/login");
    }
  }, [router, sessionStatus]);

  if (sessionStatus === "loading") {
    return (
      <AccountSessionLoadingShell brand={props.brand} labels={props.labels} />
    );
  }

  if (sessionStatus === "error") {
    return (
      <AccountSessionLoadingShell
        brand={props.brand}
        labels={props.labels}
        error={{
          message: props.labels.sessionUnavailable,
          retryLabel: props.labels.sessionRetry,
          onRetry: () => void session?.refreshSession(),
        }}
      />
    );
  }

  if (sessionStatus === "unauthenticated") {
    return null;
  }

  return (
    <AccountProfileProvider key={session?.user?.id ?? "anonymous"}>
      <AccountShellFrame {...props} />
    </AccountProfileProvider>
  );
}

function AccountShellFrame({
  brand,
  children,
  labels,
  languageLabel,
  signOutFailedLabel,
}: AccountShellProps) {
  const { profile } = useAccountProfile();
  const session = useOptionalAuthSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerId = useId();

  // A rail that becomes visible while the modal drawer is open would leave the
  // page inert, so close the drawer when the desktop breakpoint is reached.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const handleChange = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener("change", handleChange);
    return () => desktop.removeEventListener("change", handleChange);
  }, []);

  const displayName = profile?.fullName ?? session?.user?.fullName ?? "";
  const greeting = displayName
    ? fillTemplate(labels.greeting, { name: displayName })
    : "";
  const subtitle =
    pathname === "/account/bookings"
      ? labels.bookingsSubtitle
      : pathname === "/account/profile"
        ? labels.profileSubtitle
        : labels.overviewSubtitle;

  return (
    <div
      data-account-shell
      className="surface-ivory flex min-h-dvh bg-surface-ivory text-foreground print:bg-white"
    >
      <aside className="hidden w-64 shrink-0 border-e border-workspace-gold bg-black lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden">
        <AccountSidebarContent
          brand={brand}
          labels={labels}
          signOutFailedLabel={signOutFailedLabel}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-workspace-gold/40 bg-black px-4 text-white sm:gap-3 lg:h-[76px] lg:px-6 print:hidden">
          <button
            type="button"
            data-account-menu-trigger
            aria-expanded={menuOpen}
            aria-controls={drawerId}
            aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
            onClick={() => setMenuOpen(true)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-xs)] text-white/80 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p
              data-account-greeting
              className="truncate text-sm font-semibold text-white sm:text-base"
            >
              {greeting}
            </p>
            <p className="hidden truncate text-xs text-white/60 sm:block">
              {subtitle}
            </p>
          </div>

          <div className="hidden shrink-0 lg:block">
            <LanguageSwitcher label={languageLabel} />
          </div>

          <Link
            href="/booking"
            data-book-new-trip
            aria-label={labels.bookNewTrip}
            onClick={() => clearBookingHandoff()}
            className={cn(
              buttonVariants({ variant: "primary", size: "md" }),
              "shrink-0 px-3 sm:px-4",
            )}
          >
            <Plus aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">{labels.bookNewTrip}</span>
          </Link>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0"
        >
          {children}
        </main>
      </div>

      <WorkspaceDrawer
        id={drawerId}
        brand={brand}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={labels.menuTitle}
        closeLabel={labels.closeMenu}
      >
        <div className="flex h-full flex-col">
          <div className="px-4 pb-2 [&_a]:px-2">
            <LanguageSwitcher label={languageLabel} />
          </div>
          <div className="flex-1">
            <AccountSidebarContent
              brand={brand}
              labels={labels}
              onNavigate={() => setMenuOpen(false)}
              showBrand={false}
              signOutFailedLabel={signOutFailedLabel}
            />
          </div>
        </div>
      </WorkspaceDrawer>
    </div>
  );
}
