"use client";

import type { ReactNode } from "react";
import {
  Ban,
  CheckCircle2,
  Clock3,
  Info,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { TRIPS } from "../model/fixtures";
import { formatCount } from "../model/format";
import { getMemberTripCount, isLastActiveAdmin } from "../model/members";
import type { CorporateMember, MemberStatus } from "../model/types";
import { MemberActionMenu, type MemberAction } from "./member-action-menu";

type MembersLabels = AppMessages["dashboard"]["members"];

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

export function MembersEmptyState({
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

export function MembersTable({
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

export function MembersMobileList({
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
