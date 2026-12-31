"use client";

import { useSyncExternalStore } from "react";
import {
  buildAuthReturnPath,
  sanitizeAuthReturnPath,
  type SafeAuthReturnPath,
} from "@/lib/auth/return-path";

const subscribe = () => () => {};

function getClientReturnPath(): SafeAuthReturnPath | null {
  if (typeof window === "undefined") {
    return null;
  }
  const params = new URLSearchParams(window.location.search);
  return sanitizeAuthReturnPath(params.get("next"));
}

function getServerReturnPath(): SafeAuthReturnPath | null {
  return null;
}

/**
 * Reads and strictly validates `?next=` after hydration without
 * useSearchParams, keeping /login and /signup statically prerenderable.
 */
export function useAuthReturnPath(locale: string): {
  returnPath: SafeAuthReturnPath | null;
  rawNext: string | null;
} {
  const returnPath = useSyncExternalStore(
    subscribe,
    getClientReturnPath,
    getServerReturnPath,
  );

  return {
    returnPath,
    rawNext: returnPath ? buildAuthReturnPath(locale, returnPath) : null,
  };
}
