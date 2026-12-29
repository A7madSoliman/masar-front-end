"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_CORPORATE_SEARCH_LENGTH } from "@/lib/api/corporate";
import {
  cancelCorporateMemberInvite,
  changeCorporateMemberRole,
  disableCorporateMember,
  inviteCorporateMember,
  listCorporateMembers,
  reactivateCorporateMember,
  resendCorporateMemberInvite,
} from "@/lib/api/corporate-members";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import type { MemberAction } from "../components/member-action-menu";
import { useCorporateWorkspace } from "../components/workspace-context";
import { adaptCorporateMember } from "../model/corporate-api-adapter";
import {
  isAbortError,
  mapInviteMemberApiError,
  mapMemberActionApiError,
  type MappedInviteApiError,
} from "../model/corporate-errors";
import { fillTemplate } from "../model/format";
import type { MemberStatusFilter } from "../model/members";
import type {
  CorporateMember,
  CorporateMemberSummary,
  CorporatePagination,
  CorporateRole,
} from "../model/types";
import { useWorkspaceSessionGuard } from "./use-workspace-session-guard";

const PAGE_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 300;

type MembersLabels = AppMessages["dashboard"]["members"];

export type MembersData =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      summary: CorporateMemberSummary;
      members: readonly CorporateMember[];
      pagination: CorporatePagination;
    };

export type InviteSubmitResult =
  { ok: true } | ({ ok: false } & MappedInviteApiError);

const EMPTY_MEMBERS: readonly CorporateMember[] = [];

const EMPTY_SUMMARY: CorporateMemberSummary = {
  total: 0,
  active: 0,
  pending: 0,
  disabled: 0,
  activeAdmins: 0,
};

/**
 * Admin-only hook powering `/dashboard/members` via `/api/v1/corporate/members*`.
 * Must only be mounted inside the synchronous `role === "admin"` branch so
 * employees issue zero requests.
 */
export function useCorporateMembers({
  labels,
  locale,
  data,
  onCancelPendingFocus,
}: {
  labels: MembersLabels;
  locale: AppLocale;
  data?: MembersData;
  onCancelPendingFocus: (nextMemberId: string | null) => void;
}) {
  const {
    organizationId,
    requestOrganizationId,
    memberId: activeMemberId,
  } = useCorporateWorkspace();
  const {
    sessionRef,
    isMountedRef,
    handleCorporateAccessError,
    isStaleRequest,
  } = useWorkspaceSessionGuard();

  const [statusFilter, setStatusFilter] = useState<MemberStatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [liveData, setLiveData] = useState<MembersData>({ status: "loading" });
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSearchTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSearchTimer();
    };
  }, [clearSearchTimer]);

  const handleSearchChange = useCallback(
    (nextValue: string) => {
      const clamped = nextValue.slice(0, MAX_CORPORATE_SEARCH_LENGTH);
      setSearchInput(clamped);
      setAnnouncement("");
      clearSearchTimer();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        setDebouncedQuery(clamped);
        setPage(1);
      }, SEARCH_DEBOUNCE_MS);
    },
    [clearSearchTimer],
  );

  const handleStatusChange = useCallback(
    (nextStatus: MemberStatusFilter) => {
      clearSearchTimer();
      setDebouncedQuery(searchInput);
      setStatusFilter(nextStatus);
      setPage(1);
      setAnnouncement("");
    },
    [clearSearchTimer, searchInput],
  );

  const resetFilters = useCallback(() => {
    clearSearchTimer();
    setStatusFilter("all");
    setSearchInput("");
    setDebouncedQuery("");
    setPage(1);
    setAnnouncement("");
  }, [clearSearchTimer]);

  const handleRetry = useCallback(() => {
    setActionError(null);
    setLiveData({ status: "loading" });
    setReloadNonce((current) => current + 1);
  }, []);

  const dismissActionError = useCallback(() => {
    setActionError(null);
  }, []);

  useEffect(() => {
    if (data !== undefined || !organizationId) {
      return;
    }

    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();

    listCorporateMembers(
      {
        page,
        limit: PAGE_LIMIT,
        status: statusFilter,
        search: debouncedQuery,
        organizationId: requestOrganizationId,
      },
      controller.signal,
    )
      .then((response) => {
        if (
          controller.signal.aborted ||
          isStaleRequest(requestUserId, organizationId)
        ) {
          return;
        }
        setLiveData({
          status: "ready",
          summary: response.summary,
          members: response.members.map(adaptCorporateMember),
          pagination: response.pagination,
        });
        setHasLoadedOnce(true);
      })
      .catch(async (error) => {
        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          isAbortError(error)
        ) {
          return;
        }
        const handled = await handleCorporateAccessError(error, requestUserId);
        if (!handled && isMountedRef.current) {
          setLiveData({ status: "error" });
          setHasLoadedOnce(true);
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    data,
    organizationId,
    requestOrganizationId,
    page,
    statusFilter,
    debouncedQuery,
    reloadNonce,
    handleCorporateAccessError,
    isMountedRef,
    isStaleRequest,
    sessionRef,
  ]);

  const activeData = data ?? liveData;
  const displayedMembers =
    activeData.status === "ready" ? activeData.members : EMPTY_MEMBERS;
  const summary: CorporateMemberSummary =
    activeData.status === "ready" ? activeData.summary : EMPTY_SUMMARY;
  const pagination: CorporatePagination =
    activeData.status === "ready"
      ? activeData.pagination
      : { page, limit: PAGE_LIMIT, total: 0, totalPages: 0 };

  const submitInvite = useCallback(
    async (payload: {
      email: string;
      role: CorporateRole;
      fullName?: string;
    }): Promise<InviteSubmitResult> => {
      const requestUserId = sessionRef.current?.user?.id ?? null;
      setActionError(null);
      try {
        const response = await inviteCorporateMember(
          { ...payload, locale },
          {
            organizationId: requestOrganizationId,
          },
        );
        if (!isMountedRef.current) {
          return { ok: true };
        }
        const invited = adaptCorporateMember(response.member);
        setLiveData((current) =>
          current.status === "ready"
            ? { ...current, summary: response.summary }
            : current,
        );
        setAnnouncement(
          fillTemplate(labels.announcements.invited, { name: invited.name }),
        );
        if (page !== 1) {
          setPage(1);
        } else {
          setReloadNonce((current) => current + 1);
        }
        return { ok: true };
      } catch (error) {
        const handled = await handleCorporateAccessError(error, requestUserId);
        if (handled || !isMountedRef.current) {
          return { ok: false, fieldErrors: {}, formError: null };
        }
        const mapped = mapInviteMemberApiError(
          error,
          labels.inviteDialog.errors,
        );
        return { ok: false, ...mapped };
      }
    },
    [
      handleCorporateAccessError,
      isMountedRef,
      labels.announcements.invited,
      labels.inviteDialog.errors,
      locale,
      page,
      requestOrganizationId,
      sessionRef,
    ],
  );

  const runMemberAction = useCallback(
    async (action: MemberAction, member: CorporateMember) => {
      if (pendingMemberId !== null) {
        return;
      }
      const requestUserId = sessionRef.current?.user?.id ?? null;
      setPendingMemberId(member.id);
      setActionError(null);

      try {
        const options = { organizationId: requestOrganizationId };
        switch (action) {
          case "resend": {
            const response = await resendCorporateMemberInvite(
              member.id,
              options,
            );
            if (!isMountedRef.current) return;
            const updated = adaptCorporateMember(response.member);
            // resend-invite intentionally omits `summary`; update row in-place cleanly.
            setLiveData((current) =>
              current.status === "ready"
                ? {
                    ...current,
                    members: current.members.map((item) =>
                      item.id === updated.id ? updated : item,
                    ),
                  }
                : current,
            );
            setAnnouncement(
              fillTemplate(labels.announcements.resent, { name: member.name }),
            );
            break;
          }
          case "cancel": {
            const index = displayedMembers.findIndex(
              (item) => item.id === member.id,
            );
            const nextMember =
              displayedMembers[index + 1] ??
              (index > 0 ? displayedMembers[index - 1] : undefined);

            const response = await cancelCorporateMemberInvite(
              member.id,
              options,
            );
            if (!isMountedRef.current) return;

            onCancelPendingFocus(nextMember?.id ?? null);
            setLiveData((current) =>
              current.status === "ready"
                ? { ...current, summary: response.summary }
                : current,
            );
            setAnnouncement(
              fillTemplate(labels.announcements.cancelled, {
                name: member.name,
              }),
            );
            if (displayedMembers.length <= 1 && page > 1) {
              setPage((current) => Math.max(1, current - 1));
            } else {
              setReloadNonce((current) => current + 1);
            }
            break;
          }
          case "makeAdmin":
          case "makeEmployee": {
            const nextRole: CorporateRole =
              action === "makeAdmin" ? "admin" : "employee";
            const response = await changeCorporateMemberRole(
              member.id,
              nextRole,
              options,
            );
            if (!isMountedRef.current) return;

            if (member.id === activeMemberId && nextRole === "employee") {
              await sessionRef.current?.refreshSession();
              return;
            }
            setLiveData((current) =>
              current.status === "ready"
                ? { ...current, summary: response.summary }
                : current,
            );
            setAnnouncement(
              fillTemplate(
                action === "makeAdmin"
                  ? labels.announcements.madeAdmin
                  : labels.announcements.madeEmployee,
                { name: member.name },
              ),
            );
            setReloadNonce((current) => current + 1);
            break;
          }
          case "disable": {
            const response = await disableCorporateMember(member.id, options);
            if (!isMountedRef.current) return;

            if (member.id === activeMemberId) {
              await sessionRef.current?.refreshSession();
              return;
            }
            setLiveData((current) =>
              current.status === "ready"
                ? { ...current, summary: response.summary }
                : current,
            );
            setAnnouncement(
              fillTemplate(labels.announcements.disabled, {
                name: member.name,
              }),
            );
            setReloadNonce((current) => current + 1);
            break;
          }
          case "reactivate": {
            const response = await reactivateCorporateMember(
              member.id,
              options,
            );
            if (!isMountedRef.current) return;
            setLiveData((current) =>
              current.status === "ready"
                ? { ...current, summary: response.summary }
                : current,
            );
            setAnnouncement(
              fillTemplate(labels.announcements.reactivated, {
                name: member.name,
              }),
            );
            setReloadNonce((current) => current + 1);
            break;
          }
        }
      } catch (error) {
        const handled = await handleCorporateAccessError(error, requestUserId);
        if (!handled && isMountedRef.current) {
          const mapped = mapMemberActionApiError(error, labels.errors);
          setActionError(mapped.message);
          if (mapped.shouldRefetch) {
            setReloadNonce((current) => current + 1);
          }
        }
      } finally {
        if (isMountedRef.current) {
          setPendingMemberId(null);
        }
      }
    },
    [
      activeMemberId,
      displayedMembers,
      handleCorporateAccessError,
      isMountedRef,
      labels.announcements,
      labels.errors,
      onCancelPendingFocus,
      page,
      pendingMemberId,
      requestOrganizationId,
      sessionRef,
    ],
  );

  const hasActiveFilters = statusFilter !== "all" || searchInput.trim() !== "";

  return {
    statusFilter,
    searchInput,
    page,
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
    hasLoadedOnce: data !== undefined ? true : hasLoadedOnce,
    pendingMemberId,
    announcement,
    actionError,
    dismissActionError,
    submitInvite,
    runMemberAction,
  };
}
