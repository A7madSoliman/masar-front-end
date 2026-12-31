"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { LogOut, Menu, Plus, UserRound } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { WorkspaceDrawer } from "@/components/layout/workspace-drawer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthSessionUnavailable } from "@/features/auth/auth-card-shell";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { clearBookingHandoff, stageBookingHandoff } from "@/features/booking";
import { STATEMENT_ID_REGEX } from "@/lib/api/corporate";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { fillTemplate, formatStatementMonth } from "../model/format";
import { NoCorporateAccessState } from "./no-corporate-access-state";
import {
  CorporateWorkspaceProvider,
  useCorporateWorkspace,
} from "./workspace-context";
import { WorkspaceSidebarContent } from "./workspace-sidebar";

type ShellLabels = AppMessages["dashboard"]["shell"];

export interface WorkspaceShellProps {
  brand: string;
  children: ReactNode;
  labels: ShellLabels;
  languageLabel: string;
  locale: AppLocale;
  signOutFailedLabel?: string;
}

const ACCEPT_INVITE_PATH = "/dashboard/accept-invite";
const EXPENSES_DETAIL_PREFIX = "/dashboard/expenses/";

function isMalformedExpenseDetailPath(pathname: string): boolean {
  if (!pathname.startsWith(EXPENSES_DETAIL_PREFIX)) {
    return false;
  }
  const segment = pathname.slice(EXPENSES_DETAIL_PREFIX.length);
  return (
    segment.length > 0 &&
    !segment.includes("/") &&
    !STATEMENT_ID_REGEX.test(segment)
  );
}

function WorkspaceSessionLoadingShell({
  brand,
  labels,
  fallbackContent,
  error,
}: {
  brand: string;
  labels: ShellLabels;
  fallbackContent?: ReactNode;
  error?: { message: string; retryLabel: string; onRetry: () => void };
}) {
  return (
    <div
      data-workspace-shell
      data-workspace-auth-loading={error ? undefined : "true"}
      data-workspace-auth-error={error ? "true" : undefined}
      className="surface-ivory flex min-h-dvh bg-surface-ivory text-foreground"
    >
      <aside className="hidden w-64 shrink-0 border-e border-workspace-gold bg-black lg:sticky lg:top-0 lg:block lg:h-dvh">
        <div className="flex h-16 shrink-0 items-center px-5 lg:h-[76px]">
          <BrandMark brand={brand} variant="header" />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center border-b border-workspace-gold/40 bg-black px-4 text-white lg:h-[76px] lg:px-6">
          <Skeleton className="h-5 w-48 bg-white/15" />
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
              {fallbackContent ?? (
                <>
                  <Skeleton className="h-8 w-56" />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {Array.from({ length: 4 }, (_, index) => (
                      <Skeleton
                        key={index}
                        className="h-[120px] w-full rounded-[12px]"
                      />
                    ))}
                  </div>
                  <Skeleton className="h-64 w-full rounded-[12px]" />
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function MinimalCorporateShell({
  brand,
  children,
  labels,
  languageLabel,
  showSignOut,
}: {
  brand: string;
  children: ReactNode;
  labels: ShellLabels;
  languageLabel: string;
  showSignOut: boolean;
}) {
  const session = useOptionalAuthSession();
  const router = useRouter();

  const handleSignOut = async () => {
    const ok = await session?.signOut();
    if (ok === false) {
      return;
    }
    clearBookingHandoff();
    router.replace("/login");
  };

  return (
    <div
      data-workspace-shell
      className="surface-ivory flex min-h-dvh flex-col bg-surface-ivory text-foreground"
    >
      <header className="sticky top-0 z-30 flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-workspace-gold/40 bg-black px-4 py-2.5 text-white lg:min-h-[76px] lg:px-6">
        <BrandMark brand={brand} variant="header" />
        <div className="order-last flex w-full justify-center sm:order-none sm:ms-auto sm:w-auto sm:justify-end">
          <LanguageSwitcher label={languageLabel} />
        </div>
        {showSignOut ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/account"
              className="hidden min-h-11 items-center gap-2 rounded-[var(--radius-xs)] px-3 text-sm font-medium text-workspace-gold-soft transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              <UserRound aria-hidden="true" className="size-4" />
              <span>{labels.personalAccount}</span>
            </Link>
            <button
              type="button"
              data-workspace-sign-out
              aria-label={labels.signOut}
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-xs)] px-3 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              <span className="hidden sm:inline">{labels.signOut}</span>
            </button>
          </div>
        ) : null}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 items-start justify-center px-4 py-8 sm:px-6 lg:px-8 lg:py-12"
      >
        <div className="w-full max-w-2xl">{children}</div>
      </main>
    </div>
  );
}

function WorkspaceFrame({
  brand,
  children,
  labels,
  languageLabel,
  locale,
  signOutFailedLabel,
}: WorkspaceShellProps) {
  const {
    memberships,
    activeMembership,
    setOrganizationId,
    organizationSelectionRequired,
  } = useCorporateWorkspace();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerId = useId();
  const isAcceptInviteRoute = pathname === ACCEPT_INVITE_PATH;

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

  if (!activeMembership) {
    return (
      <MinimalCorporateShell
        brand={brand}
        labels={labels}
        languageLabel={languageLabel}
        showSignOut
      >
        {isAcceptInviteRoute ? (
          children
        ) : (
          <NoCorporateAccessState labels={labels.noAccess} />
        )}
      </MinimalCorporateShell>
    );
  }

  const greeting = fillTemplate(labels.greeting, {
    organization: activeMembership.organizationName,
  });
  const tripsActive = pathname === "/dashboard/trips";
  const expensesActive =
    pathname === "/dashboard/expenses" ||
    pathname.startsWith("/dashboard/expenses/");
  const membersActive = pathname === "/dashboard/members";
  const subtitle = tripsActive
    ? labels.tripsSubtitle
    : expensesActive
      ? labels.expensesSubtitle
      : membersActive
        ? labels.membersSubtitle
        : fillTemplate(labels.subtitle, {
            month: formatStatementMonth(locale),
          });

  return (
    <div
      data-workspace-shell
      className="surface-ivory flex min-h-dvh bg-surface-ivory text-foreground print:bg-white"
    >
      <aside className="hidden w-64 shrink-0 border-e border-workspace-gold bg-black lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden">
        <WorkspaceSidebarContent
          brand={brand}
          labels={labels}
          role={activeMembership.role}
          memberships={memberships}
          activeOrganizationId={activeMembership.organizationId}
          onSelectOrganization={setOrganizationId}
          signOutFailedLabel={signOutFailedLabel}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-workspace-gold/40 bg-black px-4 text-white sm:gap-3 lg:h-[76px] lg:px-6 print:hidden">
          <button
            type="button"
            data-workspace-menu-trigger
            aria-expanded={menuOpen}
            aria-controls={drawerId}
            aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
            onClick={() => setMenuOpen(true)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-xs)] text-white/80 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white sm:text-base">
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
            data-create-trip
            aria-label={labels.createTrip}
            onClick={() =>
              stageBookingHandoff({
                kind: "corporate",
                organizationId: activeMembership.organizationId,
                organizationName: activeMembership.organizationName,
              })
            }
            className={cn(
              buttonVariants({ variant: "primary", size: "md" }),
              "shrink-0 px-3 sm:px-4",
            )}
          >
            <Plus aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">{labels.createTrip}</span>
          </Link>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0"
        >
          {organizationSelectionRequired && memberships.length > 1 ? (
            <div className="mb-5 print:hidden" data-org-context-notice>
              <Alert variant="info" surface="light">
                <AlertDescription>
                  {labels.organizationContextNotice}
                </AlertDescription>
              </Alert>
            </div>
          ) : null}
          <div key={activeMembership.organizationId}>{children}</div>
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
            <WorkspaceSidebarContent
              brand={brand}
              labels={labels}
              role={activeMembership.role}
              memberships={memberships}
              activeOrganizationId={activeMembership.organizationId}
              onSelectOrganization={setOrganizationId}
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

/**
 * Session-backed corporate workspace shell with an obsidian rail, topbar and
 * ivory content canvas. Redirects unauthenticated visitors to `/login`, gates
 * non-members cleanly with `NoCorporateAccessState`, and isolates active
 * organization state in React memory only.
 */
export function WorkspaceShell(props: WorkspaceShellProps) {
  const session = useOptionalAuthSession();
  const pathname = usePathname();
  const router = useRouter();
  const isAcceptInviteRoute = pathname === ACCEPT_INVITE_PATH;
  const sessionStatus = session?.status ?? "unauthenticated";

  useEffect(() => {
    if (sessionStatus === "unauthenticated" && !isAcceptInviteRoute) {
      router.replace("/login");
    }
  }, [isAcceptInviteRoute, router, sessionStatus]);

  if (sessionStatus === "loading") {
    return (
      <WorkspaceSessionLoadingShell
        brand={props.brand}
        labels={props.labels}
        fallbackContent={
          isMalformedExpenseDetailPath(pathname) ? props.children : undefined
        }
      />
    );
  }

  if (sessionStatus === "error") {
    return (
      <WorkspaceSessionLoadingShell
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
    if (isAcceptInviteRoute) {
      return (
        <MinimalCorporateShell
          brand={props.brand}
          labels={props.labels}
          languageLabel={props.languageLabel}
          showSignOut={false}
        >
          {props.children}
        </MinimalCorporateShell>
      );
    }
    return null;
  }

  return (
    <CorporateWorkspaceProvider key={session?.user?.id ?? "anonymous"}>
      <WorkspaceFrame {...props} />
    </CorporateWorkspaceProvider>
  );
}
