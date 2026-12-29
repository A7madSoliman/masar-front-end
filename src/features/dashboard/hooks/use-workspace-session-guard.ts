"use client";

import { useCallback, useEffect, useRef } from "react";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { useRouter } from "@/lib/i18n/navigation";
import { useOptionalCorporateWorkspace } from "../components/workspace-context";
import {
  isCorporateAdminRequiredError,
  isCorporateMembershipRequiredError,
  isOrganizationContextRequiredError,
  isUnauthorizedApiError,
} from "../model/corporate-errors";

/**
 * Shared expectedUserId-guarded session & RBAC recovery hook for corporate
 * dashboard hooks. Never imports from `src/features/account/` to preserve
 * strict feature isolation.
 */
export function useWorkspaceSessionGuard() {
  const session = useOptionalAuthSession();
  const workspace = useOptionalCorporateWorkspace();
  const router = useRouter();
  const isMountedRef = useRef(true);
  const sessionRef = useRef(session);
  const workspaceRef = useRef(workspace);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  const handleUnauthorized = useCallback(
    (expectedUserId: string | null) => {
      if (!isMountedRef.current) {
        return;
      }
      const latestSession = sessionRef.current;
      if (latestSession) {
        if (latestSession.status !== "authenticated") {
          return;
        }
        if (
          expectedUserId !== null &&
          latestSession.user?.id !== expectedUserId
        ) {
          return;
        }
        if (expectedUserId !== null && latestSession.clearSessionIfMatches) {
          if (!latestSession.clearSessionIfMatches(expectedUserId)) {
            return;
          }
        } else {
          latestSession.setAuthenticatedUser(null);
        }
      }
      router.replace("/login");
    },
    [router],
  );

  /**
   * Handles 401 session expiry, 403 revoked membership/admin demotion, and
   * 400 multi-org context requirement. Returns `true` when the error was
   * handled by refreshing/redirecting the workspace context.
   */
  const handleCorporateAccessError = useCallback(
    async (error: unknown, expectedUserId: string | null): Promise<boolean> => {
      if (!isMountedRef.current) {
        return true;
      }

      if (isUnauthorizedApiError(error)) {
        handleUnauthorized(expectedUserId);
        return true;
      }

      const latestSession = sessionRef.current;
      if (
        latestSession &&
        expectedUserId !== null &&
        latestSession.user?.id !== expectedUserId
      ) {
        return true;
      }

      if (
        isCorporateMembershipRequiredError(error) ||
        isCorporateAdminRequiredError(error)
      ) {
        if (latestSession) {
          await latestSession.refreshSession();
        }
        return true;
      }

      if (isOrganizationContextRequiredError(error)) {
        workspaceRef.current?.setOrganizationSelectionRequired(true);
        if (latestSession) {
          await latestSession.refreshSession();
        }
        return true;
      }

      return false;
    },
    [handleUnauthorized],
  );

  const isStaleRequest = useCallback(
    (expectedUserId: string | null, expectedOrgId: string | null): boolean => {
      if (!isMountedRef.current) {
        return true;
      }
      const latestSession = sessionRef.current;
      if (
        latestSession &&
        (latestSession.status !== "authenticated" ||
          (expectedUserId !== null &&
            latestSession.user?.id !== expectedUserId))
      ) {
        return true;
      }
      const latestOrgId = workspaceRef.current?.organizationId ?? null;
      if (expectedOrgId !== null && latestOrgId !== expectedOrgId) {
        return true;
      }
      return false;
    },
    [],
  );

  return {
    session,
    sessionRef,
    workspaceRef,
    isMountedRef,
    handleUnauthorized,
    handleCorporateAccessError,
    isStaleRequest,
  };
}
