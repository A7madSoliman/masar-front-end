"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Info,
  RotateCcw,
  Search,
  SearchX,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  UserRound,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldControlVariants } from "@/components/ui/field-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { fillTemplate, formatCount } from "../model/format";
import { MEMBERS, TRIPS } from "../model/fixtures";
import {
  cancelInvitation,
  changeMemberRole,
  DEFAULT_MEMBER_FILTERS,
  disableMember,
  filterMembers,
  getMemberSummary,
  getMemberTripCount,
  hasActiveMemberFilters,
  isLastActiveAdmin,
  MEMBER_STATUS_FILTERS,
  reactivateMember,
  resendInvitation,
  type MemberFilters,
  type MemberMutationResult,
  type MemberStatusFilter,
  type MemberSummary,
} from "../model/members";
import type { CorporateMember, MemberStatus } from "../model/types";
import { AdminRestrictedState } from "./admin-restricted-state";
import { InviteMemberDialog } from "./invite-member-dialog";
import { MemberActionMenu, type MemberAction } from "./member-action-menu";
import { useWorkspaceRole } from "./workspace-role-context";

type MembersLabels = AppMessages["dashboard"]["members"];
type KpiKey = "total" | "active" | "pending" | "disabled";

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

const KPI_CONFIG: ReadonlyArray<{
  key: KpiKey;
  icon: LucideIcon;
  tint: string;
}> = [
  { key: "total", icon: Users, tint: "bg-brand-soft text-brand-link" },
  {
    key: "active",
    icon: UserCheck,
    tint: "bg-success-bg text-success-fg",
  },
  {
    key: "pending",
    icon: Clock3,
    tint: "bg-warning-bg text-warning-fg",
  },
  {
    key: "disabled",
    icon: UserX,
    tint: "bg-danger-bg text-danger-fg",
  },
];

const STATUS_VISUALS: Record<
  MemberStatus,
  { variant: "success" | "warning" | "danger"; icon: LucideIcon }
> = {
  active: { variant: "success", icon: CheckCircle2 },
  pending: { variant: "warning", icon: Clock3 },
  disabled: { variant: "danger", icon: Ban },
};

function MemberStatusBadge({
  status,
  labels,
}: {
  status: MemberStatus;
  labels: MembersLabels["status"];
}) {
  const visual = STATUS_VISUALS[status];
  const Icon = visual.icon;
  return (
    <Badge
      variant={visual.variant}
      surface="light"
      icon={<Icon className="size-3.5" />}
    >
      {labels[status]}
    </Badge>
  );
}

function MembersHeader({
  labels,
  onInvite,
}: {
  labels: MembersLabels;
  onInvite?: () => void;
}) {
  return (
    <header
      data-members-header
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <div className="min-w-0 space-y-1">
        <h1 className="masar-heading-md text-foreground-strong">
          {labels.title}
        </h1>
        <p className="text-sm text-foreground-muted">{labels.description}</p>
      </div>
      {onInvite ? (
        <Button
          type="button"
          variant="primary"
          size="md"
          shape="pill"
          data-invite-member-trigger
          onClick={onInvite}
          className="min-h-12 w-full px-5 sm:w-auto"
        >
          <UserPlus aria-hidden="true" className="size-4" />
          <span>{labels.invite}</span>
        </Button>
      ) : null}
    </header>
  );
}

function MemberKpis({
  summary,
  labels,
  locale,
}: {
  summary: MemberSummary;
  labels: MembersLabels;
  locale: AppLocale;
}) {
  return (
    <ul
      aria-label={labels.kpi.label}
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
    >
      {KPI_CONFIG.map(({ key, icon: Icon, tint }) => (
        <li
          key={key}
          data-member-kpi={key}
          className="flex min-w-0 flex-col items-start gap-2.5 rounded-[16px] border border-border bg-surface-light p-3.5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:gap-3 sm:p-4"
        >
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-12 shrink-0 items-center justify-center rounded-full",
              tint,
            )}
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs leading-snug font-medium text-foreground-muted sm:text-sm">
              {labels.kpi[key]}
            </p>
            <p
              data-member-kpi-value={key}
              className="mt-0.5 text-2xl leading-tight font-semibold text-foreground-strong tabular-nums"
            >
              <bdi dir="ltr">{formatCount(summary[key], locale)}</bdi>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function MemberIdentity({ member }: { member: CorporateMember }) {
  const emailOnly = member.name === member.email;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-link"
      >
        <UserRound className="size-4.5" />
      </span>
      <div className="min-w-0">
        {emailOnly ? (
          <p className="text-sm leading-snug font-semibold break-all text-foreground">
            <bdi dir="ltr">{member.email}</bdi>
          </p>
        ) : (
          <>
            <p className="text-sm leading-snug font-semibold text-foreground">
              {member.name}
            </p>
            <p className="mt-0.5 text-xs break-all text-foreground-muted">
              <bdi dir="ltr">{member.email}</bdi>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function MembersEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      data-member-empty
      className="flex flex-col items-center gap-2 px-6 py-12 text-center"
    >
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link">
        {icon}
      </span>
      <p className="masar-heading-sm text-foreground-strong">{title}</p>
      <p className="max-w-md text-sm text-foreground-muted">{description}</p>
      {action}
    </div>
  );
}

function MemberCardActions({
  member,
  members,
  labels,
  onAction,
}: {
  member: CorporateMember;
  members: readonly CorporateMember[];
  labels: MembersLabels;
  onAction: (action: MemberAction, member: CorporateMember) => void;
}) {
  const locked = isLastActiveAdmin(member, members);
  const buttonClass =
    "min-h-11 flex-1 px-3 text-xs sm:flex-none sm:px-4 sm:text-sm";
  const dangerButtonClass = cn(
    buttonClass,
    "border-danger-border text-danger-fg hover:border-danger-fg hover:bg-danger-bg",
  );

  if (member.status === "pending") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-member-action="resend"
          onClick={() => onAction("resend", member)}
          className={buttonClass}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          <span>{labels.actions.resend}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-member-action="cancel"
          onClick={() => onAction("cancel", member)}
          className={dangerButtonClass}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          <span>{labels.actions.cancel}</span>
        </Button>
      </div>
    );
  }

  if (member.status === "disabled") {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        shape="pill"
        data-member-action="reactivate"
        onClick={() => onAction("reactivate", member)}
        className={buttonClass}
      >
        <RotateCcw aria-hidden="true" className="size-4" />
        <span>{labels.actions.reactivate}</span>
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {member.role === "admin" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            shape="pill"
            data-member-action="makeEmployee"
            disabled={locked}
            aria-disabled={locked ? "true" : undefined}
            onClick={() => onAction("makeEmployee", member)}
            className={buttonClass}
          >
            <UserMinus aria-hidden="true" className="size-4" />
            <span>{labels.actions.makeEmployee}</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            shape="pill"
            data-member-action="makeAdmin"
            onClick={() => onAction("makeAdmin", member)}
            className={buttonClass}
          >
            <ShieldCheck aria-hidden="true" className="size-4" />
            <span>{labels.actions.makeAdmin}</span>
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-member-action="disable"
          disabled={locked}
          aria-disabled={locked ? "true" : undefined}
          onClick={() => onAction("disable", member)}
          className={dangerButtonClass}
        >
          <Ban aria-hidden="true" className="size-4" />
          <span>{labels.actions.disable}</span>
        </Button>
      </div>
      {locked ? (
        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-foreground-muted">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-warning-fg"
          />
          <span>{labels.actions.lastAdminNote}</span>
        </p>
      ) : null}
    </div>
  );
}

function MembersTable({
  displayedMembers,
  allMembers,
  labels,
  locale,
  captionId,
  onAction,
}: {
  displayedMembers: readonly CorporateMember[];
  allMembers: readonly CorporateMember[];
  labels: MembersLabels;
  locale: AppLocale;
  captionId: string;
  onAction: (action: MemberAction, member: CorporateMember) => void;
}) {
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="hidden overflow-x-auto overscroll-contain md:block"
    >
      <table className="w-full min-w-[43rem] border-collapse text-start text-sm">
        <caption id={captionId} className="sr-only">
          {labels.table.caption}
        </caption>
        <thead>
          <tr className="bg-surface-field text-foreground-muted">
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.member}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.role}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.trips}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-start text-xs font-medium whitespace-nowrap"
            >
              {labels.table.status}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-end text-xs font-medium whitespace-nowrap"
            >
              {labels.table.action}
            </th>
          </tr>
        </thead>
        <tbody>
          {displayedMembers.map((member) => (
            <tr
              key={member.id}
              data-member-row={member.id}
              className="border-t border-border/70 align-middle"
            >
              <td className="px-4 py-3">
                <MemberIdentity member={member} />
              </td>
              <td className="px-4 py-3 text-sm text-foreground">
                {member.role === "admin"
                  ? labels.roles.admin
                  : labels.roles.employee}
              </td>
              <td className="px-4 py-3 font-semibold text-foreground tabular-nums">
                {formatCount(getMemberTripCount(member.id, TRIPS), locale)}
              </td>
              <td className="px-4 py-3">
                <MemberStatusBadge
                  status={member.status}
                  labels={labels.status}
                />
              </td>
              <td className="px-4 py-3 text-end">
                <div className="flex justify-end">
                  <MemberActionMenu
                    member={member}
                    members={allMembers}
                    labels={labels}
                    onAction={onAction}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MembersMobileList({
  displayedMembers,
  allMembers,
  labels,
  locale,
  onAction,
}: {
  displayedMembers: readonly CorporateMember[];
  allMembers: readonly CorporateMember[];
  labels: MembersLabels;
  locale: AppLocale;
  onAction: (action: MemberAction, member: CorporateMember) => void;
}) {
  return (
    <ul aria-label={labels.table.caption} className="md:hidden">
      {displayedMembers.map((member) => (
        <li
          key={member.id}
          data-member-card={member.id}
          className="min-w-0 space-y-3 border-t border-border/70 p-4 first:border-t-0"
        >
          <div className="space-y-2">
            <MemberIdentity member={member} />
            <div className="flex flex-wrap items-center gap-2">
              <MemberStatusBadge
                status={member.status}
                labels={labels.status}
              />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.table.role}
              </dt>
              <dd className="mt-0.5 text-foreground">
                {member.role === "admin"
                  ? labels.roles.admin
                  : labels.roles.employee}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                {labels.table.trips}
              </dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {formatCount(getMemberTripCount(member.id, TRIPS), locale)}
              </dd>
            </div>
          </dl>

          <MemberCardActions
            member={member}
            members={allMembers}
            labels={labels}
            onAction={onAction}
          />
        </li>
      ))}
    </ul>
  );
}

function MembersLoading({ labels }: { labels: MembersLabels }) {
  return (
    <div className="space-y-5">
      <MembersHeader labels={labels} />
      <div aria-busy="true" className="space-y-5">
        <p role="status" className="sr-only">
          {labels.loading}
        </p>
        <div
          aria-hidden="true"
          className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={index}
              className="h-[132px] rounded-[16px] sm:h-[88px]"
            />
          ))}
        </div>
        <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-border/70 p-4 sm:p-5">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-6 w-10 rounded-[var(--radius-pill)]" />
          </div>
          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap gap-3">
              <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-44" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-pill)] sm:w-56" />
            </div>
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function MembersError({ labels }: { labels: MembersLabels }) {
  return (
    <div className="space-y-5">
      <MembersHeader labels={labels} />
      <Card
        surface="light"
        padding="none"
        data-member-error
        className={CARD_CLASS_NAME}
      >
        <div className="p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
        </div>
      </Card>
    </div>
  );
}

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
  const statusId = useId();
  const searchId = useId();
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
            <search
              aria-label={labels.filters.label}
              className="flex min-w-0 flex-1 flex-wrap items-end gap-3 xl:justify-end"
            >
              <div className="w-full space-y-1 sm:w-auto">
                <label
                  htmlFor={statusId}
                  className="block text-xs font-medium text-foreground-muted"
                >
                  {labels.filters.status}
                </label>
                <div className="relative">
                  <select
                    id={statusId}
                    data-member-status-filter
                    value={filters.status}
                    onChange={(event) =>
                      updateFilters({
                        status: event.target.value as MemberStatusFilter,
                      })
                    }
                    className={cn(
                      fieldControlVariants({
                        surface: "light",
                        shape: "pill",
                      }),
                      "h-12 min-h-12 w-full appearance-none ps-4 pe-10 text-base sm:w-auto",
                    )}
                  >
                    <option value="all">{labels.filters.allStatuses}</option>
                    {MEMBER_STATUS_FILTERS.filter(
                      (status): status is MemberStatus => status !== "all",
                    ).map((status) => (
                      <option key={status} value={status}>
                        {labels.status[status]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
                  />
                </div>
              </div>

              <div className="w-full space-y-1 sm:min-w-[13rem] sm:flex-1 xl:w-[17rem] xl:flex-none">
                <label
                  htmlFor={searchId}
                  className="block text-xs font-medium text-foreground-muted"
                >
                  {labels.filters.search}
                </label>
                <Input
                  id={searchId}
                  data-member-search
                  type="search"
                  value={filters.query}
                  onChange={(event) =>
                    updateFilters({ query: event.target.value })
                  }
                  placeholder={labels.filters.searchPlaceholder}
                  surface="light"
                  shape="pill"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  startAdornment={<Search className="size-4" />}
                  className="h-12 min-h-12 px-4 py-2 ps-10 text-base"
                />
              </div>

              {activeFilters && displayedMembers.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  shape="pill"
                  data-member-reset
                  onClick={resetFilters}
                  className="min-h-12 w-full px-3 text-sm sm:w-auto"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  {labels.filters.reset}
                </Button>
              ) : null}
            </search>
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
  const { role } = useWorkspaceRole();

  if (role !== "admin") {
    return <AdminRestrictedState labels={labels.restricted} scope="members" />;
  }

  return <AdminMembers labels={labels} locale={locale} data={data} />;
}
