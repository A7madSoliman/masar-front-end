"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import type {
  ActiveOrganizationMembership,
  CorporateRole,
} from "@/lib/api/auth";

export interface CorporateWorkspaceValue {
  memberships: readonly ActiveOrganizationMembership[];
  activeMembership: ActiveOrganizationMembership | null;
  organizationId: string | null;
  organizationName: string;
  /**
   * Attached as `X-Organization-Id` ONLY when the user belongs to 2+ active
   * organizations (or after an explicit `ORGANIZATION_CONTEXT_REQUIRED` recovery).
   * Single-org users pass `undefined` and rely on backend auto-resolve.
   */
  requestOrganizationId: string | undefined;
  role: CorporateRole | null;
  memberId: string | null;
  hasMultipleOrganizations: boolean;
  setOrganizationId: (organizationId: string) => void;
  organizationSelectionRequired: boolean;
  setOrganizationSelectionRequired: (required: boolean) => void;
}

const CorporateWorkspaceContext = createContext<CorporateWorkspaceValue | null>(
  null,
);

const EMPTY_MEMBERSHIPS: readonly ActiveOrganizationMembership[] = [];

/**
 * Derives corporate workspace role and active organization strictly from the
 * authenticated Single Identity session (`AuthSessionContext`). Organization
 * selection stays strictly in React state (never Web Storage or URLs).
 */
export function CorporateWorkspaceProvider({
  children,
  initialMemberships,
}: {
  children: ReactNode;
  /** Optional override used only in isolated component tests without AuthSessionProvider. */
  initialMemberships?: readonly ActiveOrganizationMembership[];
}) {
  const session = useOptionalAuthSession();
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [organizationSelectionRequired, setOrganizationSelectionRequired] =
    useState(false);

  const memberships = useMemo<readonly ActiveOrganizationMembership[]>(() => {
    if (session) {
      return session.memberships;
    }
    return initialMemberships ?? EMPTY_MEMBERSHIPS;
  }, [session, initialMemberships]);

  const activeMembership = useMemo<ActiveOrganizationMembership | null>(() => {
    if (memberships.length === 0) {
      return null;
    }
    if (selectedOrgId) {
      const matched = memberships.find(
        (membership) => membership.organizationId === selectedOrgId,
      );
      if (matched) {
        return matched;
      }
    }
    return memberships[0] ?? null;
  }, [memberships, selectedOrgId]);

  const setOrganizationId = useCallback((organizationId: string) => {
    setSelectedOrgId(organizationId);
    setOrganizationSelectionRequired(false);
  }, []);

  const hasMultipleOrganizations = memberships.length > 1;
  const organizationId = activeMembership?.organizationId ?? null;
  const requestOrganizationId =
    hasMultipleOrganizations && organizationId ? organizationId : undefined;

  const value = useMemo<CorporateWorkspaceValue>(
    () => ({
      memberships,
      activeMembership,
      organizationId,
      organizationName: activeMembership?.organizationName ?? "",
      requestOrganizationId,
      role: activeMembership?.role ?? null,
      memberId: activeMembership?.memberId ?? null,
      hasMultipleOrganizations,
      setOrganizationId,
      organizationSelectionRequired,
      setOrganizationSelectionRequired,
    }),
    [
      memberships,
      activeMembership,
      organizationId,
      requestOrganizationId,
      hasMultipleOrganizations,
      setOrganizationId,
      organizationSelectionRequired,
    ],
  );

  return (
    <CorporateWorkspaceContext.Provider value={value}>
      {children}
    </CorporateWorkspaceContext.Provider>
  );
}

export function useOptionalCorporateWorkspace(): CorporateWorkspaceValue | null {
  return useContext(CorporateWorkspaceContext);
}

export function useCorporateWorkspace(): CorporateWorkspaceValue {
  const value = useContext(CorporateWorkspaceContext);
  if (!value) {
    throw new Error(
      "useCorporateWorkspace must be used inside CorporateWorkspaceProvider.",
    );
  }
  return value;
}
