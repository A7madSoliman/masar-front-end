"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { Menu, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import { stageBookingHandoff } from "@/features/booking";
import { WorkspaceDrawer } from "@/components/layout/workspace-drawer";
import { fillTemplate, formatStatementMonth } from "../model/format";
import { ORGANIZATION } from "../model/fixtures";
import {
  WorkspaceRoleProvider,
  useWorkspaceRole,
} from "./workspace-role-context";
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

function WorkspaceFrame({
  brand,
  children,
  labels,
  languageLabel,
  locale,
  signOutFailedLabel,
}: WorkspaceShellProps) {
  const { role, setRole } = useWorkspaceRole();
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

  const greeting = fillTemplate(labels.greeting, {
    organization: ORGANIZATION.name,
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
    <div className="surface-ivory flex min-h-dvh bg-surface-ivory text-foreground print:bg-white">
      <aside className="hidden w-64 shrink-0 border-e border-workspace-gold bg-black lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden">
        <WorkspaceSidebarContent
          brand={brand}
          labels={labels}
          role={role}
          onRoleChange={setRole}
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
                organizationId: ORGANIZATION.id,
                organizationName: ORGANIZATION.name,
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
            <WorkspaceSidebarContent
              brand={brand}
              labels={labels}
              role={role}
              onRoleChange={setRole}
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
 * Role-aware corporate workspace shell with an obsidian rail, topbar and
 * ivory content canvas. Role switching is a frontend simulation.
 */
export function WorkspaceShell(props: WorkspaceShellProps) {
  return (
    <WorkspaceRoleProvider>
      <WorkspaceFrame {...props} />
    </WorkspaceRoleProvider>
  );
}
