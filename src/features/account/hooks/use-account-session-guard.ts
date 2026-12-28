"use client";

import { useCallback, useEffect, useRef } from "react";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { useRouter } from "@/lib/i18n/navigation";

/**
 * Shared expectedUserId-guarded 401 handler for the account screens.
 * A mid-flight session switch must never clear or redirect a newer session:
 * the latest session is read from sessionRef at error time and only cleared
 * when it still matches the user that issued the request.
 */
export function useAccountSessionGuard() {
  const session = useOptionalAuthSession();
  const router = useRouter();
  const isMountedRef = useRef(true);
  const sessionRef = useRef(session);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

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

  return { session, sessionRef, isMountedRef, handleUnauthorized };
}
