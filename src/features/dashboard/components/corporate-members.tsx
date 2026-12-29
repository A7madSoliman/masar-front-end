"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { RotateCcw, SearchX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { MEMBERS } from "../model/fixtures";
import { fillTemplate, formatCount } from "../model/format";
import {
  cancelInvitation,
  changeMemberRole,
  DEFAULT_MEMBER_FILTERS,
  disableMember,
  filterMembers,
  getMemberSummary,
  hasActiveMemberFilters,
  reactivateMember,
  resendInvitation,
  type MemberFilters,
  type MemberMutationResult,
} from "../model/members";
import type { CorporateMember } from "../model/types";
import { AdminRestrictedState } from "./admin-restricted-state";
import { InviteMemberDialog } from "./invite-member-dialog";
import type { MemberAction } from "./member-action-menu";
import {
  MemberKpis,
  MembersError,
  MembersFilterToolbar,
  MembersHeader,
  MembersLoading,
} from "./members-overview-chrome";
import {
  MembersEmptyState,
  MembersMobileList,
  MembersTable,
} from "./members-roster-list";
import { useCorporateWorkspace } from "./workspace-context";

type MembersLabels = AppMessages["dashboard"]["members"];

export type MembersData =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; members: readonly CorporateMember[] };

export const DEFAULT_MEMBERS_DATA: MembersData = {
  status: "ready",
  members: MEMBERS,
};

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function AdminMembers({
  labels,
  locale,
  data,
}: {
  labels: MembersLabels;
  locale: AppLocale;
  data: MembersData;
}) {
  const [members, setMembers] = useState<CorporateMember[]>(() =>
    data.status === "ready" ? [...data.members] : [],
  );
  const [filters, setFilters] = useState<MemberFilters>(DEFAULT_MEMBER_FILTERS);
  const [announcement, setAnnouncement] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const captionId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<{ nextMemberId: string | null } | null>(null);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_MEMBER_FILTERS);
    setAnnouncement("");
  }, []);

  const updateFilters = (patch: Partial<MemberFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setAnnouncement("");
  };

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    const root = viewRef.current;
    if (!root) return;

    const isVisible = (element: HTMLElement) => {
      let current: HTMLElement | null = element;
      while (current) {
        const style = window.getComputedStyle(current);
        if (style.display === "none" || style.visibility === "hidden") {
          return false;
        }
        current = current.parentElement;
      }
      return true;
    };
    const findVisible = (selector: string) =>
      Array.from(root.querySelectorAll<HTMLElement>(selector)).find(
        isVisible,
      ) ?? null;

    const nextMemberId =
      pending.nextMemberId &&
      members.some((member) => member.id === pending.nextMemberId)
        ? pending.nextMemberId
        : null;
    let target: HTMLElement | null = null;
    if (nextMemberId) {
      target =
        findVisible(`[data-member-actions-trigger="${nextMemberId}"]`) ??
        findVisible(
          `[data-member-card="${nextMemberId}"] [data-member-action]`,
        );
    }
    target ??=
      findVisible("[data-invite-member-trigger]") ??
      findVisible("[data-member-search]");
    target?.focus();
  }, [members]);

  if (data.status === "loading") {
    return <MembersLoading labels={labels} />;
  }

  if (data.status === "error") {
    return <MembersError labels={labels} />;
  }

  const summary = getMemberSummary(members);
  const displayedMembers = filterMembers(filters, members);
  const noMembers = members.length === 0;
  const noMatches = !noMembers && displayedMembers.length === 0;
  const activeFilters = hasActiveMemberFilters(filters);
  const countLabel = fillTemplate(
    displayedMembers.length === 1 ? labels.resultCountOne : labels.resultCount,
    {
      count: formatCount(displayedMembers.length, locale),
    },
  );
  const liveMessage = announcement || countLabel;

  const applyResult = (result: MemberMutationResult, message: string) => {
    if (!result.ok) return;
    setMembers(result.members);
    setAnnouncement(message);
  };

  const handleInvited = (
    nextMembers: CorporateMember[],
    invitee: CorporateMember,
  ) => {
    setMembers(nextMembers);
    setAnnouncement(
      fillTemplate(labels.announcements.invited, { name: invitee.name }),
    );
  };

  const handleAction = (action: MemberAction, member: CorporateMember) => {
    switch (action) {
      case "resend":
        applyResult(
          resendInvitation(members, member.id),
          fillTemplate(labels.announcements.resent, { name: member.name }),
        );
        break;
      case "cancel": {
        const index = displayedMembers.findIndex(
          (displayed) => displayed.id === member.id,
        );
        const nextMember =
          displayedMembers[index + 1] ??
          (index > 0 ? displayedMembers[index - 1] : undefined);
        const result = cancelInvitation(members, member.id);
        if (result.ok) {
          pendingFocusRef.current = { nextMemberId: nextMember?.id ?? null };
        }
        applyResult(
          result,
          fillTemplate(labels.announcements.cancelled, { name: member.name }),
        );
        break;
      }
      case "makeAdmin":
        applyResult(
          changeMemberRole(members, member.id, "admin"),
          fillTemplate(labels.announcements.madeAdmin, { name: member.name }),
        );
        break;
      case "makeEmployee":
        applyResult(
          changeMemberRole(members, member.id, "employee"),
          fillTemplate(labels.announcements.madeEmployee, {
            name: member.name,
          }),
        );
        break;
      case "disable":
        applyResult(
          disableMember(members, member.id),
          fillTemplate(labels.announcements.disabled, { name: member.name }),
        );
        break;
      case "reactivate":
        applyResult(
          reactivateMember(members, member.id),
          fillTemplate(labels.announcements.reactivated, { name: member.name }),
        );
        break;
    }
  };

  return (
    <div ref={viewRef} className="space-y-5" data-members-view>
      <MembersHeader labels={labels} onInvite={() => setInviteOpen(true)} />

      <MemberKpis summary={summary} labels={labels} locale={locale} />

      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="flex flex-col gap-4 border-b border-border/70 p-4 sm:p-5 xl:flex-row xl:items-end xl:justify-between xl:gap-x-4">
          <div className="flex min-h-11 flex-wrap items-center gap-2.5">
            <h2 className="masar-heading-sm text-foreground-strong">
              {labels.table.title}
            </h2>
            <span
              data-member-count
              aria-label={countLabel}
              className="inline-flex min-h-6 items-center justify-center rounded-[var(--radius-pill)] bg-brand-soft px-2.5 text-sm font-semibold text-brand-link tabular-nums"
            >
              {formatCount(displayedMembers.length, locale)}
            </span>
          </div>

          {!noMembers ? (
            <MembersFilterToolbar
              filters={filters}
              labels={labels}
              activeFilters={activeFilters}
              showReset={displayedMembers.length > 0}
              onUpdateFilters={updateFilters}
              onResetFilters={resetFilters}
            />
          ) : null}
        </div>

        <p role="status" data-member-announcement className="sr-only">
          {liveMessage}
        </p>

        {noMembers ? (
          <MembersEmptyState
            icon={<Users aria-hidden="true" className="size-6" />}
            title={labels.emptyTitle}
            description={labels.emptyDescription}
          />
        ) : noMatches ? (
          <MembersEmptyState
            icon={<SearchX aria-hidden="true" className="size-6" />}
            title={labels.noMatchesTitle}
            description={labels.noMatchesDescription}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                shape="pill"
                data-member-reset
                onClick={resetFilters}
                className="mt-2 min-h-11"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                {labels.filters.reset}
              </Button>
            }
          />
        ) : (
          <>
            <MembersTable
              displayedMembers={displayedMembers}
              allMembers={members}
              labels={labels}
              locale={locale}
              captionId={captionId}
              onAction={handleAction}
            />
            <MembersMobileList
              displayedMembers={displayedMembers}
              allMembers={members}
              labels={labels}
              locale={locale}
              onAction={handleAction}
            />
          </>
        )}
      </Card>

      <p className="text-xs text-foreground-subtle">{labels.simulationNote}</p>

      <InviteMemberDialog
        open={inviteOpen}
        labels={labels}
        members={members}
        onClose={() => setInviteOpen(false)}
        onInvited={handleInvited}
      />
    </div>
  );
}

/**
 * Admin-gated corporate members view. The simulated role is checked
 * synchronously before any roster data, counts or controls are derived. Roster
 * mutations and filters stay in memory only.
 */
export function CorporateMembers({
  labels,
  locale,
  data = DEFAULT_MEMBERS_DATA,
}: {
  labels: MembersLabels;
  locale: AppLocale;
  data?: MembersData;
}) {
  const { role } = useCorporateWorkspace();

  if (role !== "admin") {
    return <AdminRestrictedState labels={labels.restricted} scope="members" />;
  }

  return <AdminMembers labels={labels} locale={locale} data={data} />;
}
