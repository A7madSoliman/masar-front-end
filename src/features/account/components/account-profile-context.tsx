"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

  const handleUnauthorized = useCallback(() => {
    session?.setAuthenticatedUser(null);
    router.replace("/login");
  }, [router, session]);

  const loadProfile = useCallback(
    async (signal?: AbortSignal) => {
      setStatus("loading");
      try {
        const response = await getAccountProfile(signal);
        if (signal?.aborted) {
          return;
        }
        const adapted = adaptAccountProfile(response.profile);
        setProfile(adapted);
        setSummary(response.summary);
        setStatus("ready");
      } catch (error) {
        if (signal?.aborted || isAbortError(error)) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized();
          return;
        }
        setStatus("error");
      }
    },
    [handleUnauthorized],
  );

  useEffect(() => {
    if (hasInitialProfile) {
      return;
    }
    const controller = new AbortController();
    getAccountProfile(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }
        setProfile(adaptAccountProfile(response.profile));
        setSummary(response.summary);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return;
        }
        if (isUnauthorizedApiError(error)) {
          handleUnauthorized();
          return;
        }
        setStatus("error");
      });

    return () => {
      controller.abort();
    };
  }, [hasInitialProfile, handleUnauthorized]);

  const refreshProfile = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  const saveProfile = useCallback(
    async (input: ProfileUpdateInput): Promise<PersonalProfile> => {
      const currentPhone = profile?.phone ?? null;
      const payload = buildProfileUpdatePayload({ phone: currentPhone }, input);
      try {
        const response = await updateAccountProfile(payload);
        const adapted = adaptAccountProfile(response.profile);
        setProfile(adapted);
        setStatus("ready");
        if (session?.user) {
          session.setAuthenticatedUser({
            ...session.user,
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
          handleUnauthorized();
        }
        throw error;
      }
    },
    [handleUnauthorized, profile?.phone, session],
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
