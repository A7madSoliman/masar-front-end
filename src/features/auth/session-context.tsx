"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { getMe, logout } from "@/lib/api/auth";
import type { ActiveOrganizationMembership, AuthUser } from "@/lib/api/auth";
import { clearInviteToken } from "@/lib/auth/invite-handoff";

export type AuthSessionStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthSessionValue {
  user: AuthUser | null;
  status: AuthSessionStatus;
  memberships: ActiveOrganizationMembership[];
  hasCorporateAccess: boolean;
  setAuthenticatedUser: (user: AuthUser | null) => void;
  updateAuthenticatedUserIfMatches?: (
    expectedUserId: string,
    updater: (current: AuthUser) => AuthUser,
  ) => void;
  clearSessionIfMatches?: (expectedUserId: string) => boolean;
  refreshSession: () => Promise<AuthUser | null>;
  signOut: () => Promise<boolean>;
  signOutError?: boolean;
  clearSignOutError?: () => void;
}

const AuthSessionContext = createContext<AuthSessionValue | null>(null);

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

/**
 * Hydrates the Single Identity session from the backend HttpOnly JWT cookie
 * via GET /api/v1/auth/me without storing tokens or PII in Web Storage.
 */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthSessionStatus>("loading");
  const [signOutError, setSignOutError] = useState(false);
  const activeUserIdRef = useRef<string | null>(null);
  const sessionVersionRef = useRef(0);
  const activeMeControllerRef = useRef<AbortController | null>(null);

  const abortInFlightMe = useCallback(() => {
    activeMeControllerRef.current?.abort();
    activeMeControllerRef.current = null;
  }, []);

  const commitUser = useCallback((nextUser: AuthUser | null) => {
    activeUserIdRef.current = nextUser?.id ?? null;
    setUser(nextUser);
    setStatus(nextUser ? "authenticated" : "unauthenticated");
    if (nextUser) {
      setSignOutError(false);
    }
  }, []);

  const hydrate = useCallback(
    async (signal?: AbortSignal) => {
      const version = ++sessionVersionRef.current;
      abortInFlightMe();
      const controller = new AbortController();
      activeMeControllerRef.current = controller;

      const onExternalAbort = () => controller.abort();
      if (signal) {
        if (signal.aborted) {
          controller.abort();
        } else {
          signal.addEventListener("abort", onExternalAbort, { once: true });
        }
      }

      try {
        const response = await getMe(controller.signal);
        if (
          controller.signal.aborted ||
          sessionVersionRef.current !== version
        ) {
          return null;
        }
        commitUser(response.user);
        return response.user;
      } catch (error) {
        if (
          controller.signal.aborted ||
          isAbortError(error) ||
          sessionVersionRef.current !== version
        ) {
          return null;
        }
        // Treat 401 or unreachable API cleanly as unauthenticated with no console noise.
        commitUser(null);
        return null;
      } finally {
        if (signal) {
          signal.removeEventListener("abort", onExternalAbort);
        }
        if (activeMeControllerRef.current === controller) {
          activeMeControllerRef.current = null;
        }
      }
    },
    [abortInFlightMe, commitUser],
  );

  useEffect(() => {
    const version = ++sessionVersionRef.current;
    abortInFlightMe();
    const controller = new AbortController();
    activeMeControllerRef.current = controller;
    getMe(controller.signal)
      .then((response) => {
        if (
          controller.signal.aborted ||
          sessionVersionRef.current !== version
        ) {
          return;
        }
        commitUser(response.user);
      })
      .catch((error) => {
        if (
          controller.signal.aborted ||
          isAbortError(error) ||
          sessionVersionRef.current !== version
        ) {
          return;
        }
        // Treat 401 or unreachable API cleanly as unauthenticated with no console noise.
        commitUser(null);
      })
      .finally(() => {
        if (activeMeControllerRef.current === controller) {
          activeMeControllerRef.current = null;
        }
      });
    return () => {
      controller.abort();
      if (activeMeControllerRef.current === controller) {
        activeMeControllerRef.current = null;
      }
    };
  }, [abortInFlightMe, commitUser]);

  const setAuthenticatedUser = useCallback(
    (nextUser: AuthUser | null) => {
      sessionVersionRef.current += 1;
      abortInFlightMe();
      setSignOutError(false);
      commitUser(nextUser);
    },
    [abortInFlightMe, commitUser],
  );

  const updateAuthenticatedUserIfMatches = useCallback(
    (expectedUserId: string, updater: (current: AuthUser) => AuthUser) => {
      if (activeUserIdRef.current !== expectedUserId) {
        return;
      }
      setUser((current) => {
        if (!current || current.id !== expectedUserId) {
          return current;
        }
        const updated = updater(current);
        activeUserIdRef.current = updated.id;
        return updated;
      });
      setStatus("authenticated");
    },
    [],
  );

  const clearSessionIfMatches = useCallback(
    (expectedUserId: string) => {
      if (activeUserIdRef.current !== expectedUserId) {
        return false;
      }
      sessionVersionRef.current += 1;
      abortInFlightMe();
      setSignOutError(false);
      commitUser(null);
      return true;
    },
    [abortInFlightMe, commitUser],
  );

  const refreshSession = useCallback(() => hydrate(), [hydrate]);

  const clearSignOutError = useCallback(() => {
    setSignOutError(false);
  }, []);

  const signOut = useCallback(async (): Promise<boolean> => {
    const version = ++sessionVersionRef.current;
    abortInFlightMe();
    setSignOutError(false);
    try {
      await logout({ keepalive: true });
      clearInviteToken();
      if (sessionVersionRef.current === version) {
        commitUser(null);
      }
      return true;
    } catch {
      if (sessionVersionRef.current === version) {
        setSignOutError(true);
      }
      return false;
    }
  }, [abortInFlightMe, commitUser]);

  const memberships = useMemo(() => user?.memberships ?? [], [user]);
  const hasCorporateAccess = memberships.length > 0;

  const value = useMemo<AuthSessionValue>(
    () => ({
      user,
      status,
      memberships,
      hasCorporateAccess,
      setAuthenticatedUser,
      updateAuthenticatedUserIfMatches,
      clearSessionIfMatches,
      refreshSession,
      signOut,
      signOutError,
      clearSignOutError,
    }),
    [
      user,
      status,
      memberships,
      hasCorporateAccess,
      setAuthenticatedUser,
      updateAuthenticatedUserIfMatches,
      clearSessionIfMatches,
      refreshSession,
      signOut,
      signOutError,
      clearSignOutError,
    ],
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useOptionalAuthSession(): AuthSessionValue | null {
  return useContext(AuthSessionContext);
}

export function useAuthSession(): AuthSessionValue {
  const value = useContext(AuthSessionContext);
  if (!value) {
    throw new Error("useAuthSession must be used inside AuthSessionProvider.");
  }
  return value;
}
