"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applyProfileUpdate,
  PERSONAL_PROFILE,
  type PersonalProfile,
  type ProfileUpdateInput,
} from "../model/profile";

interface AccountProfileValue {
  profile: PersonalProfile;
  updateProfile: (input: ProfileUpdateInput) => void;
}

const AccountProfileContext = createContext<AccountProfileValue | null>(null);

/**
 * Holds the simulated personal profile in React state only. Updates survive
 * client-side navigation inside the account shell and reset on reload;
 * nothing is persisted or serialized into URLs or Web Storage.
 */
export function AccountProfileProvider({
  children,
  initialProfile = PERSONAL_PROFILE,
}: {
  children: ReactNode;
  initialProfile?: PersonalProfile;
}) {
  const [profile, setProfile] = useState<PersonalProfile>(initialProfile);
  const updateProfile = useCallback((input: ProfileUpdateInput) => {
    setProfile((current) => applyProfileUpdate(current, input));
  }, []);
  const value = useMemo(
    () => ({ profile, updateProfile }),
    [profile, updateProfile],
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
