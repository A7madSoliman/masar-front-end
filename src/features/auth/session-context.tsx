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
  signOut: () => Promise<void>;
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
  const activeUserIdRef = useRef<string | null>(null);

  const commitUser = useCallback((nextUser: AuthUser | null) => {
    activeUserIdRef.current = nextUser?.id ?? null;
    setUser(nextUser);
    setStatus(nextUser ? "authenticated" : "unauthenticated");
  }, []);

  const hydrate = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await getMe(signal);
        if (signal?.aborted) {
          return null;
        }
        commitUser(response.user);
        return response.user;
      } catch (error) {
        if (signal?.aborted || isAbortError(error)) {
          return null;
        }
        // Treat 401 or unreachable API cleanly as unauthenticated with no console noise.
        commitUser(null);
        return null;
      }
    },
    [commitUser],
  );

  useEffect(() => {
    const controller = new AbortController();
    getMe(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }
        commitUser(response.user);
      })
      .catch((error) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return;
        }
        // Treat 401 or unreachable API cleanly as unauthenticated with no console noise.
        commitUser(null);
      });
    return () => {
      controller.abort();
    };
  }, [commitUser]);

  const setAuthenticatedUser = useCallback(
    (nextUser: AuthUser | null) => {
      commitUser(nextUser);
    },
    [commitUser],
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
      commitUser(null);
      return true;
    },
    [commitUser],
  );

  const refreshSession = useCallback(() => hydrate(), [hydrate]);

  const signOut = useCallback(async () => {
    commitUser(null);
    try {
      await logout({ keepalive: true });
    } catch {
      // Cookie clearing failure should never trap the user in a signed-in UI state.
    }
  }, [commitUser]);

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
