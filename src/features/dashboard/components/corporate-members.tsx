"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { RotateCcw, SearchX, Users, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  useCorporateMembers,
  type MembersData,
} from "../hooks/use-corporate-members";
import { fillTemplate, formatCount } from "../model/format";
import { AdminRestrictedState } from "./admin-restricted-state";
import { InviteMemberDialog } from "./invite-member-dialog";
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
import { PaginationControls } from "./pagination-controls";
import { useCorporateWorkspace } from "./workspace-context";

type MembersLabels = AppMessages["dashboard"]["members"];

export type { MembersData };

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function AdminMembers({
  labels,
  locale,
  data,
}: {
  labels: MembersLabels;
  locale: AppLocale;
  data?: MembersData;
}) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const captionId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<{ nextMemberId: string | null } | null>(null);

  const scheduleCancelFocus = useCallback((nextMemberId: string | null) => {
    pendingFocusRef.current = { nextMemberId };
  }, []);

  const {
    statusFilter,
    searchInput,
    setPage,
    handleStatusChange,
    handleSearchChange,
    resetFilters,
    handleRetry,
    activeData,
    summary,
    displayedMembers,
    pagination,
    hasActiveFilters,
    hasLoadedOnce,
    pendingMemberId,
    announcement,
    actionError,
    dismissActionError,
    submitInvite,
    runMemberAction,
  } = useCorporateMembers({
    labels,
    locale,
    data,
    onCancelPendingFocus: scheduleCancelFocus,
  });

  useEffect(() => {
    if (activeData.status !== "ready") return;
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
      displayedMembers.some((member) => member.id === pending.nextMemberId)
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
  }, [activeData.status, displayedMembers]);

  if (activeData.status === "loading" && !hasLoadedOnce) {
    return <MembersLoading labels={labels} />;
  }

  if (activeData.status === "error" && !hasLoadedOnce) {
    return (
      <MembersError
        labels={labels}
        onRetry={data === undefined ? handleRetry : undefined}
      />
    );
  }

  const noMembers =
    activeData.status === "ready" && summary.total === 0 && !hasActiveFilters;
  const noMatches =
    activeData.status === "ready" && !noMembers && pagination.total === 0;
  const showFilters =
    !noMembers || hasActiveFilters || activeData.status !== "ready";
  const countLabel =
    activeData.status === "ready"
      ? fillTemplate(
          pagination.total === 1 ? labels.resultCountOne : labels.resultCount,
          { count: formatCount(pagination.total, locale) },
        )
      : labels.loading;
  const liveMessage = announcement || countLabel;

  return (
    <div ref={viewRef} className="space-y-5" data-members-view>
      <MembersHeader labels={labels} onInvite={() => setInviteOpen(true)} />

      <MemberKpis summary={summary} labels={labels} locale={locale} />

      {actionError ? (
        <div data-member-action-error>
          <Alert variant="danger" surface="light">
            <div className="flex items-start justify-between gap-3">
              <AlertDescription>{actionError}</AlertDescription>
              <button
                type="button"
                aria-label={labels.errors.dismiss}
                onClick={dismissActionError}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-danger-fg/80 transition-colors hover:bg-danger-fg/10 hover:text-danger-fg"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          </Alert>
        </div>
      ) : null}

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
              {activeData.status === "ready"
                ? formatCount(pagination.total, locale)
                : "—"}
            </span>
          </div>

          {showFilters ? (
            <MembersFilterToolbar
              statusFilter={statusFilter}
              searchInput={searchInput}
              labels={labels}
              activeFilters={hasActiveFilters}
              showReset={displayedMembers.length > 0}
              onStatusChange={handleStatusChange}
              onSearchChange={handleSearchChange}
              onResetFilters={resetFilters}
            />
          ) : null}
        </div>

        <p role="status" data-member-announcement className="sr-only">
          {liveMessage}
        </p>

        {activeData.status === "error" ? (
          <div className="space-y-4 p-4 sm:p-5">
            <Alert variant="danger" surface="light">
              <AlertTitle>{labels.errorTitle}</AlertTitle>
              <AlertDescription>{labels.errorDescription}</AlertDescription>
            </Alert>
            <div className="flex flex-wrap items-center gap-2.5">
              {data === undefined ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  shape="pill"
                  data-corporate-members-retry
                  onClick={handleRetry}
                  className="min-h-11"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>{labels.retry}</span>
                </Button>
              ) : null}
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  shape="pill"
                  data-member-reset
                  onClick={resetFilters}
                  className="min-h-11"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>{labels.filters.reset}</span>
                </Button>
              ) : null}
            </div>
          </div>
        ) : activeData.status === "loading" ? (
          <div
            aria-busy="true"
            data-corporate-members-refetching
            className="space-y-2 p-4 sm:p-5"
          >
            <p role="status" className="sr-only">
              {labels.loading}
            </p>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : noMembers ? (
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
              pendingMemberId={pendingMemberId}
              labels={labels}
              locale={locale}
              captionId={captionId}
              onAction={(action, member) =>
                void runMemberAction(action, member)
              }
            />
            <MembersMobileList
              displayedMembers={displayedMembers}
              pendingMemberId={pendingMemberId}
              labels={labels}
              locale={locale}
              onAction={(action, member) =>
                void runMemberAction(action, member)
              }
            />
            <PaginationControls
              pagination={pagination}
              labels={labels.pagination}
              locale={locale}
              onPageChange={setPage}
              marker="members"
            />
          </>
        )}
      </Card>

      <InviteMemberDialog
        open={inviteOpen}
        labels={labels}
        onClose={() => setInviteOpen(false)}
        onInvite={submitInvite}
      />
    </div>
  );
}

/**
 * Admin-gated corporate members view. Role is checked synchronously before
 * mounting `AdminMembers` so non-admins issue zero requests to
 * `/api/v1/corporate/members*`.
 */
export function CorporateMembers({
  labels,
  locale,
  data,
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
