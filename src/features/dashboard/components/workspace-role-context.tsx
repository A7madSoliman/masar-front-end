"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CorporateRole } from "../model/types";

interface WorkspaceRoleValue {
  role: CorporateRole;
  setRole: (role: CorporateRole) => void;
}

const WorkspaceRoleContext = createContext<WorkspaceRoleValue | null>(null);

/**
 * Holds the simulated corporate role. This is a frontend preview only;
 * real tenant and role authorization belongs to the backend.
 */
export function WorkspaceRoleProvider({
  children,
  initialRole = "admin",
}: {
  children: ReactNode;
  initialRole?: CorporateRole;
}) {
  const [role, setRole] = useState<CorporateRole>(initialRole);
  const value = useMemo(() => ({ role, setRole }), [role]);

  return (
    <WorkspaceRoleContext.Provider value={value}>
      {children}
    </WorkspaceRoleContext.Provider>
  );
}

export function useWorkspaceRole(): WorkspaceRoleValue {
  const value = useContext(WorkspaceRoleContext);
  if (!value) {
    throw new Error(
      "useWorkspaceRole must be used inside WorkspaceRoleProvider.",
    );
  }
  return value;
}
