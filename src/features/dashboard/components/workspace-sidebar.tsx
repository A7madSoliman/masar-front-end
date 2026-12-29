"use client";

import { useId } from "react";
import {
  CarFront,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { fieldControlVariants } from "@/components/ui/field-control";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { clearBookingHandoff } from "@/features/booking";
import type {
  ActiveOrganizationMembership,
  CorporateRole,
} from "@/lib/api/auth";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

type ShellLabels = AppMessages["dashboard"]["shell"];

function OrganizationSwitcher({
  labels,
  memberships,
  activeOrganizationId,
  onSelectOrganization,
}: {
  labels: ShellLabels;
  memberships: readonly ActiveOrganizationMembership[];
  activeOrganizationId: string;
  onSelectOrganization: (organizationId: string) => void;
}) {
  const selectId = useId();

  return (
    <div className="space-y-2" data-org-switcher-group>
      <label
        htmlFor={selectId}
        className="block text-[11px] leading-[1.5] font-medium tracking-wide text-white/65 uppercase"
      >
        {labels.organizationLabel}
      </label>
      <div className="relative">
        <select
          id={selectId}
          data-org-switcher
          value={activeOrganizationId}
          onChange={(event) => onSelectOrganization(event.target.value)}
          className={cn(
            fieldControlVariants({ surface: "dark", shape: "rounded" }),
            "h-11 min-h-11 w-full appearance-none ps-3 pe-9 text-sm",
          )}
        >
          {memberships.map((membership) => (
            <option
              key={membership.organizationId}
              value={membership.organizationId}
            >
              {membership.organizationName}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-white/70"
        />
      </div>
    </div>
  );
}

export interface WorkspaceSidebarProps {
  brand: string;
  labels: ShellLabels;
  role: CorporateRole;
  memberships: readonly ActiveOrganizationMembership[];
  activeOrganizationId: string;
  onSelectOrganization: (organizationId: string) => void;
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
  memberships,
  activeOrganizationId,
  onSelectOrganization,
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
  const memberName = session?.user?.fullName ?? "";
  const roleLabel = role === "admin" ? labels.roleAdmin : labels.roleEmployee;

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

      <div className="shrink-0 space-y-3 border-t border-white/10 p-4">
        {memberships.length > 1 ? (
          <OrganizationSwitcher
            labels={labels}
            memberships={memberships}
            activeOrganizationId={activeOrganizationId}
            onSelectOrganization={(orgId) => {
              onSelectOrganization(orgId);
              onNavigate?.();
            }}
          />
        ) : null}

        <div
          data-workspace-identity
          className="rounded-[var(--radius-xs)] border border-white/10 bg-white/5 px-3 py-2.5"
        >
          {memberName ? (
            <p className="truncate text-xs font-semibold text-white">
              {memberName}
            </p>
          ) : null}
          <p
            data-workspace-role-badge
            className="mt-0.5 truncate text-[11px] font-medium text-brand-primary"
          >
            {roleLabel}
          </p>
        </div>

        <div className="space-y-1">
          <Link
            href="/account"
            data-workspace-personal-link
            onClick={onNavigate}
            className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-xs)] px-3 text-start text-sm font-medium text-workspace-gold-soft transition-colors hover:bg-white/10 hover:text-white"
          >
            <UserRound aria-hidden="true" className="size-4.5 shrink-0" />
            <span>{labels.personalAccount}</span>
          </Link>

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
    </div>
  );
}
