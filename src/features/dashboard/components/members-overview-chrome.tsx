"use client";

import { useId } from "react";
import {
  ChevronDown,
  Clock3,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldControlVariants } from "@/components/ui/field-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MAX_CORPORATE_SEARCH_LENGTH } from "@/lib/api/corporate";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { formatCount } from "../model/format";
import {
  MEMBER_STATUS_FILTERS,
  type MemberStatusFilter,
  type MemberSummary,
} from "../model/members";
import type { MemberStatus } from "../model/types";

type MembersLabels = AppMessages["dashboard"]["members"];
type KpiKey = "total" | "active" | "pending" | "disabled";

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

export function MembersHeader({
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

export function MemberKpis({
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

export function MembersFilterToolbar({
  statusFilter,
  searchInput,
  labels,
  activeFilters,
  showReset,
  onStatusChange,
  onSearchChange,
  onResetFilters,
}: {
  statusFilter: MemberStatusFilter;
  searchInput: string;
  labels: MembersLabels;
  activeFilters: boolean;
  showReset: boolean;
  onStatusChange: (status: MemberStatusFilter) => void;
  onSearchChange: (query: string) => void;
  onResetFilters: () => void;
}) {
  const statusId = useId();
  const searchId = useId();

  return (
    <search
      aria-label={labels.filters.label}
      className="flex min-w-0 flex-1 flex-wrap items-end gap-3 xl:justify-end"
    >
      <div className="w-full space-y-2 sm:w-auto">
        <label
          htmlFor={statusId}
          className="block text-xs leading-[1.5] font-medium text-foreground-muted"
        >
          {labels.filters.status}
        </label>
        <div className="relative">
          <select
            id={statusId}
            data-member-status-filter
            value={statusFilter}
            onChange={(event) =>
              onStatusChange(event.target.value as MemberStatusFilter)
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

      <div className="w-full space-y-2 sm:min-w-[13rem] sm:flex-1 xl:w-[17rem] xl:flex-none">
        <label
          htmlFor={searchId}
          className="block text-xs leading-[1.5] font-medium text-foreground-muted"
        >
          {labels.filters.search}
        </label>
        <Input
          id={searchId}
          data-member-search
          type="search"
          maxLength={MAX_CORPORATE_SEARCH_LENGTH}
          value={searchInput}
          onChange={(event) => onSearchChange(event.target.value)}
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

      {activeFilters && showReset ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-member-reset
          onClick={onResetFilters}
          className="min-h-12 w-full px-3 text-sm sm:w-auto"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          {labels.filters.reset}
        </Button>
      ) : null}
    </search>
  );
}

export function MembersLoading({ labels }: { labels: MembersLabels }) {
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

export function MembersError({
  labels,
  onRetry,
}: {
  labels: MembersLabels;
  onRetry?: () => void;
}) {
  return (
    <div className="space-y-5">
      <MembersHeader labels={labels} />
      <Card
        surface="light"
        padding="none"
        data-member-error
        className={CARD_CLASS_NAME}
      >
        <div className="space-y-4 p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              data-corporate-members-retry
              onClick={onRetry}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>{labels.retry}</span>
            </Button>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
