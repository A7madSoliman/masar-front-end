"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { getAccountProfile, updateAccountProfile } from "@/lib/api/account";
import { useRouter } from "@/lib/i18n/navigation";
import {
  adaptAccountProfile,
  adaptSessionUserToProfile,
  isAbortError,
  isUnauthorizedApiError,
} from "../model/account-api-adapter";
import {
  buildProfileUpdatePayload,
  type PersonalProfile,
  type ProfileUpdateInput,
} from "../model/profile";
import type { PersonalBookingSummary } from "../model/types";

export type AccountProfileStatus = "loading" | "ready" | "error";

export interface AccountProfileValue {
  profile: PersonalProfile | null;
  summary: PersonalBookingSummary | null;
  status: AccountProfileStatus;
  refreshProfile: () => Promise<void>;
  saveProfile: (input: ProfileUpdateInput) => Promise<PersonalProfile>;
}

const AccountProfileContext = createContext<AccountProfileValue | null>(null);

/**
 * Hydrates the authenticated Single Identity profile from
 * `GET /api/v1/account/profile`, persists profile updates via
 * `PATCH /api/v1/account/profile`, and immediately synchronizes
 * `AuthSessionContext` so greetings and navbar controls stay current.
 */
export function AccountProfileProvider({
  children,
  initialProfile,
  initialSummary = null,
}: {
  children: ReactNode;
  initialProfile?: PersonalProfile;
  initialSummary?: PersonalBookingSummary | null;
}) {
  const session = useOptionalAuthSession();
  const sessionStatus = session?.status ?? null;
  const router = useRouter();
  const hasInitialProfile = initialProfile !== undefined;

  const [profile, setProfile] = useState<PersonalProfile | null>(() => {
    if (initialProfile) {
      return initialProfile;
    }
    if (session?.user) {
      return adaptSessionUserToProfile(session.user);
    }
    return null;
  });
  const [summary, setSummary] = useState<PersonalBookingSummary | null>(
    initialSummary,
  );
  const [status, setStatus] = useState<AccountProfileStatus>(
    hasInitialProfile ? "ready" : "loading",
  );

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

  const loadProfile = useCallback(
    async (signal?: AbortSignal) => {
      const requestUserId = sessionRef.current?.user?.id ?? null;
      setStatus("loading");
      try {
        const response = await getAccountProfile(signal);
        if (signal?.aborted || !isMountedRef.current) {
          return;
        }
        const adapted = adaptAccountProfile(response.profile);
        const latestSession = sessionRef.current;
        if (
          latestSession &&
          (latestSession.status !== "authenticated" ||
            latestSession.user?.id !== adapted.id ||
            (requestUserId !== null && requestUserId !== adapted.id))
        ) {
          return;
        }
        setProfile(adapted);
        setSummary(response.summary);
        setStatus("ready");
      } catch (error) {
        if (signal?.aborted || !isMountedRef.current || isAbortError(error)) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized(requestUserId);
          return;
        }
        setStatus("error");
      }
    },
    [handleUnauthorized],
  );

  useEffect(() => {
    if (
      hasInitialProfile ||
      sessionStatus === "loading" ||
      sessionStatus === "unauthenticated" ||
      sessionStatus === "error"
    ) {
      return;
    }
    const requestUserId = sessionRef.current?.user?.id ?? null;
    const controller = new AbortController();
    getAccountProfile(controller.signal)
      .then((response) => {
        if (controller.signal.aborted || !isMountedRef.current) {
          return;
        }
        const adapted = adaptAccountProfile(response.profile);
        const latestSession = sessionRef.current;
        if (
          latestSession &&
          (latestSession.status !== "authenticated" ||
            latestSession.user?.id !== adapted.id ||
            (requestUserId !== null && requestUserId !== adapted.id))
        ) {
          return;
        }
        setProfile(adapted);
        setSummary(response.summary);
        setStatus("ready");
      })
      .catch((error) => {
        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          isAbortError(error)
        ) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized(requestUserId);
          return;
        }
        setStatus("error");
      });

    return () => {
      controller.abort();
    };
  }, [hasInitialProfile, handleUnauthorized, sessionStatus]);

  const refreshProfile = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  const saveProfile = useCallback(
    async (input: ProfileUpdateInput): Promise<PersonalProfile> => {
      const currentPhone = profile?.phone ?? null;
      const expectedUserId =
        profile?.id ?? sessionRef.current?.user?.id ?? null;
      const payload = buildProfileUpdatePayload({ phone: currentPhone }, input);
      try {
        const response = await updateAccountProfile(payload);
        const adapted = adaptAccountProfile(response.profile);
        if (!isMountedRef.current) {
          return adapted;
        }
        const latestSession = sessionRef.current;
        if (
          latestSession &&
          (latestSession.status !== "authenticated" ||
            latestSession.user?.id !== adapted.id ||
            (expectedUserId !== null && expectedUserId !== adapted.id))
        ) {
          return adapted;
        }
        setProfile(adapted);
        setStatus("ready");
        if (latestSession?.updateAuthenticatedUserIfMatches) {
          latestSession.updateAuthenticatedUserIfMatches(
            adapted.id,
            (current) => ({
              ...current,
              fullName: adapted.fullName,
              phone: adapted.phone,
              emailVerified: adapted.emailVerified,
              emailVerifiedAt: adapted.emailVerifiedAt,
              memberships: [...adapted.memberships],
            }),
          );
        } else if (
          latestSession?.user &&
          latestSession.user.id === adapted.id
        ) {
          latestSession.setAuthenticatedUser({
            ...latestSession.user,
            fullName: adapted.fullName,
            phone: adapted.phone,
            emailVerified: adapted.emailVerified,
            emailVerifiedAt: adapted.emailVerifiedAt,
            memberships: [...adapted.memberships],
          });
        }
        return adapted;
      } catch (error) {
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized(expectedUserId);
        }
        throw error;
      }
    },
    [handleUnauthorized, profile?.id, profile?.phone],
  );

  const value = useMemo<AccountProfileValue>(
    () => ({
      profile,
      summary,
      status,
      refreshProfile,
      saveProfile,
    }),
    [profile, summary, status, refreshProfile, saveProfile],
  );

  return (
    <AccountProfileContext.Provider value={value}>
      {children}
    </AccountProfileContext.Provider>
  );
}

export function useAccountProfile(): AccountProfileValue {
  const value = useContext(AccountProfileContext);
  if (!value) {
    throw new Error(
      "useAccountProfile must be used inside AccountProfileProvider.",
    );
  }
  return value;
}
