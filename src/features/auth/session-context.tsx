"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { getMe, logout } from "@/lib/api/auth";
import type { ActiveOrganizationMembership, AuthUser } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import { readAuthHintCookie, syncAuthHint } from "@/lib/auth/auth-hint";
import type { AuthHint } from "@/lib/auth/auth-hint";
import { clearInviteToken } from "@/lib/auth/invite-handoff";
import { clearBookingDraft } from "@/features/booking/model/draft-storage";

export type AuthSessionStatus =
  "loading" | "authenticated" | "unauthenticated" | "error";

/** Bounded retry backoff for transient `/auth/me` failures (network, 5xx, 429). */
const ME_RETRY_DELAYS_MS = [200, 400] as const;

export interface AuthSessionValue {
  user: AuthUser | null;
  status: AuthSessionStatus;
  authHint: AuthHint;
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
const subscribeNoop = () => () => {};

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function isUnauthorizedSessionError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.statusCode === 401 || error.code === "UNAUTHORIZED")
  );
}

function isRetryableSessionError(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) {
    return false;
  }
  if (error.isNetworkError) {
    return true;
  }
  return (
    error.statusCode === 408 ||
    error.statusCode === 429 ||
    error.statusCode >= 500
  );
}

function waitForRetry(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    function onAbort() {
      clearTimeout(timer);
      resolve(false);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Hydrates the Single Identity session from the backend HttpOnly JWT cookie
 * via GET /api/v1/auth/me without storing tokens or PII in Web Storage.
 */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthSessionStatus>("loading");
  const [signOutError, setSignOutError] = useState(false);
  const initialAuthHint = useSyncExternalStore<AuthHint>(
    subscribeNoop,
    readAuthHintCookie,
    () => "none",
  );
  const [committedAuthHint, setCommittedAuthHint] = useState<AuthHint | null>(
    null,
  );
  const authHint = committedAuthHint ?? initialAuthHint;
  const activeUserIdRef = useRef<string | null>(null);
  const currentUserRef = useRef<AuthUser | null>(null);
  const sessionVersionRef = useRef(0);
  const activeMeControllerRef = useRef<AbortController | null>(null);

  const abortInFlightMe = useCallback(() => {
    activeMeControllerRef.current?.abort();
    activeMeControllerRef.current = null;
  }, []);

  const commitUser = useCallback((nextUser: AuthUser | null) => {
    activeUserIdRef.current = nextUser?.id ?? null;
    currentUserRef.current = nextUser;
    const nextHint = syncAuthHint(nextUser);
    setCommittedAuthHint(nextHint);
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

      if (!currentUserRef.current) {
        setStatus("loading");
      }

      const failSession = (): AuthUser | null => {
        // Keep an already-authenticated session intact if a refresh fails.
        if (currentUserRef.current) {
          return currentUserRef.current;
        }
        activeUserIdRef.current = null;
        setUser(null);
        setStatus("error");
        return null;
      };

      try {
        const totalAttempts = ME_RETRY_DELAYS_MS.length + 1;
        for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
          if (
            controller.signal.aborted ||
            sessionVersionRef.current !== version
          ) {
            return null;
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

            // Only an explicit 401 / UNAUTHORIZED confirms the visitor is
            // signed out. Everything else (403/404, invalid JSON, malformed
            // 200 payloads, etc.) is a neutral error state.
            if (isUnauthorizedSessionError(error)) {
              commitUser(null);
              return null;
            }
            if (!isRetryableSessionError(error)) {
              return failSession();
            }

            const retryDelay = ME_RETRY_DELAYS_MS[attempt];
            if (retryDelay !== undefined) {
              const shouldRetry = await waitForRetry(
                retryDelay,
                controller.signal,
              );
              if (!shouldRetry || sessionVersionRef.current !== version) {
                return null;
              }
              continue;
            }

            // Transient failure after bounded retries: keep an existing signed-in
            // session intact if possible, otherwise expose a neutral error state
            // instead of misreporting the visitor as signed out.
            return failSession();
          }
        }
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
    const controller = new AbortController();
    void hydrate(controller.signal);
    return () => controller.abort();
  }, [hydrate]);

  useEffect(() => {
    return () => {
      // Cancel any manual refreshSession retries when the provider unmounts.
      sessionVersionRef.current += 1;
      abortInFlightMe();
    };
  }, [abortInFlightMe]);

  useEffect(() => {
    if (status !== "error" || typeof window === "undefined") {
      return;
    }
    const retryWhenOnline = () => {
      void hydrate();
    };
    window.addEventListener("online", retryWhenOnline);
    return () => window.removeEventListener("online", retryWhenOnline);
  }, [hydrate, status]);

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
      sessionVersionRef.current += 1;
      abortInFlightMe();
      setUser((current) => {
        if (!current || current.id !== expectedUserId) {
          return current;
        }
        const updated = updater(current);
        activeUserIdRef.current = updated.id;
        currentUserRef.current = updated;
        return updated;
      });
      setStatus("authenticated");
    },
    [abortInFlightMe],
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
      clearBookingDraft();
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
      authHint,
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
      authHint,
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
