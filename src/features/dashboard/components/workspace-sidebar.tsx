"use client";

import { useId } from "react";
import {
  CarFront,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import { clearBookingHandoff } from "@/features/booking";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { getMemberForRole } from "../model/selectors";
import type { CorporateRole } from "../model/types";

type ShellLabels = AppMessages["dashboard"]["shell"];

function RoleSwitcher({
  labels,
  role,
  onRoleChange,
}: {
  labels: ShellLabels;
  role: CorporateRole;
  onRoleChange: (role: CorporateRole) => void;
}) {
  const labelId = useId();
  const member = getMemberForRole(role);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span
          id={labelId}
          className="text-[11px] font-medium tracking-wide text-white/50 uppercase"
        >
          {labels.roleLabel}
        </span>
        <span className="truncate text-[11px] text-brand-primary">
          {member.name}
        </span>
      </div>
      <div
        role="group"
        aria-labelledby={labelId}
        className="grid grid-cols-2 gap-1 rounded-[var(--radius-xs)] border border-white/15 bg-white/5 p-1"
      >
        {(
          [
            ["admin", labels.roleAdmin],
            ["employee", labels.roleEmployee],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-role-option={value}
            aria-pressed={role === value}
            onClick={() => onRoleChange(value)}
            className={cn(
              "min-h-11 rounded-[calc(var(--radius-xs)-2px)] px-1 text-[11px] font-medium transition-colors",
              role === value
                ? "bg-brand-primary text-brand-ink"
                : "text-white/65 hover:bg-white/10 hover:text-white",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-white/65">
        {labels.roleNote}
      </p>
    </div>
  );
}

export interface WorkspaceSidebarProps {
  brand: string;
  labels: ShellLabels;
  role: CorporateRole;
  onRoleChange: (role: CorporateRole) => void;
  onNavigate?: () => void;
  showBrand?: boolean;
  signOutFailedLabel?: string;
}

/**
 * Obsidian workspace navigation shared by the desktop rail and the mobile drawer.
 */
export function WorkspaceSidebarContent({
  brand,
  labels,
  role,
  onRoleChange,
  onNavigate,
  showBrand = true,
  signOutFailedLabel = "Could not sign out. Please try again.",
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useOptionalAuthSession();

  const handleSignOut = async () => {
    const ok = await session?.signOut();
    if (ok === false) {
      return;
    }
    clearBookingHandoff();
    onNavigate?.();
    router.replace("/login");
  };
  const overviewActive = pathname === "/dashboard";
  const tripsActive = pathname === "/dashboard/trips";
  const expensesActive =
    pathname === "/dashboard/expenses" ||
    pathname.startsWith("/dashboard/expenses/");
  const expensesListActive = pathname === "/dashboard/expenses";
  const membersActive = pathname === "/dashboard/members";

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
          <li data-workspace-nav-item="overview">
            <Link
              href="/dashboard"
              onClick={onNavigate}
              data-active={overviewActive ? "true" : undefined}
              aria-current={overviewActive ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-[var(--radius-xs)] px-3 text-sm font-medium transition-colors",
                overviewActive
                  ? "bg-brand-secondary text-brand-ink"
                  : "text-white/75 hover:bg-white/10 hover:text-white",
              )}
            >
              <LayoutDashboard
                aria-hidden="true"
                className="size-4.5 shrink-0"
              />
              <span>{labels.overview}</span>
            </Link>
          </li>

          <li data-workspace-nav-item="trips">
            <Link
              href="/dashboard/trips"
              onClick={onNavigate}
              data-active={tripsActive ? "true" : undefined}
              aria-current={tripsActive ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-[var(--radius-xs)] px-3 text-sm font-medium transition-colors",
                tripsActive
                  ? "bg-brand-secondary text-brand-ink"
                  : "text-white/75 hover:bg-white/10 hover:text-white",
              )}
            >
              <CarFront aria-hidden="true" className="size-4.5 shrink-0" />
              <span>{labels.trips}</span>
            </Link>
          </li>

          {role === "admin" ? (
            <>
              <li data-workspace-nav-item="expenses">
                <Link
                  href="/dashboard/expenses"
                  onClick={onNavigate}
                  data-active={expensesActive ? "true" : undefined}
                  aria-current={expensesListActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-[var(--radius-xs)] px-3 text-sm font-medium transition-colors",
                    expensesActive
                      ? "bg-brand-secondary text-brand-ink"
                      : "text-white/75 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <ReceiptText
                    aria-hidden="true"
                    className="size-4.5 shrink-0"
                  />
                  <span>{labels.expenses}</span>
                </Link>
              </li>

              <li data-workspace-nav-item="members">
                <Link
                  href="/dashboard/members"
                  onClick={onNavigate}
                  data-active={membersActive ? "true" : undefined}
                  aria-current={membersActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-[var(--radius-xs)] px-3 text-sm font-medium transition-colors",
                    membersActive
                      ? "bg-brand-secondary text-brand-ink"
                      : "text-white/75 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Users aria-hidden="true" className="size-4.5 shrink-0" />
                  <span>{labels.members}</span>
                </Link>
              </li>
            </>
          ) : null}
        </ul>
      </nav>

      <div className="shrink-0 space-y-4 border-t border-white/10 p-4">
        <RoleSwitcher labels={labels} role={role} onRoleChange={onRoleChange} />
        {session?.signOutError ? (
          <div
            role="alert"
            data-workspace-sign-out-error
            className="flex items-center gap-2 rounded-[var(--radius-xs)] border border-danger-dark-border bg-danger-dark-bg px-3 py-2 text-xs text-danger-dark-fg"
          >
            <span className="min-w-0 flex-1">{signOutFailedLabel}</span>
            <button
              type="button"
              aria-label={labels.closeMenu}
              onClick={() => session.clearSignOutError?.()}
              className="shrink-0 rounded p-0.5 text-danger-dark-fg/80 hover:text-danger-dark-fg"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </div>
        ) : null}
        <button
          type="button"
          data-workspace-sign-out
          onClick={() => void handleSignOut()}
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
