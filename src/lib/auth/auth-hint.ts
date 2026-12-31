import type { AuthUser } from "@/lib/api/auth";

export const AUTH_HINT_COOKIE_NAME = "masar_auth_hint";

export type AuthHint = "none" | "personal" | "corporate";
export type ActiveAuthHint = Exclude<AuthHint, "none">;

const AUTH_HINT_COOKIE_PATTERN =
  /(?:^|;\s*)masar_auth_hint=(personal|corporate)(?:;|$)/;

/**
 * Hardcoded pre-hydration inline script (zero dynamic interpolation) that reads
 * the non-PII `masar_auth_hint` cookie before first paint and mirrors it onto
 * `document.documentElement.dataset.authHint`.
 */
export const AUTH_HINT_INLINE_SCRIPT =
  "(function(){try{var m=document.cookie.match(/(?:^|;\\s*)masar_auth_hint=(personal|corporate)(?:;|$)/);if(m){document.documentElement.dataset.authHint=m[1];}else{delete document.documentElement.dataset.authHint;}}catch(e){}})();";

const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function isHttpsProtocol(): boolean {
  return (
    typeof window !== "undefined" && window.location?.protocol === "https:"
  );
}

function applyAuthHintDataset(hint: AuthHint): void {
  if (typeof document === "undefined") {
    return;
  }
  const root = document.documentElement;
  if (!root) {
    return;
  }
  if (hint === "personal" || hint === "corporate") {
    root.dataset.authHint = hint;
  } else {
    delete root.dataset.authHint;
  }
}

/**
 * Subscribes to in-tab auth-hint cookie mutations for `useSyncExternalStore`.
 */
export function subscribeAuthHint(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Reads and strictly validates the non-PII `masar_auth_hint` cookie.
 * Returns `"none"` during SSR, on cookie-access errors, or for any unknown value.
 */
export function readAuthHintCookie(): AuthHint {
  if (typeof document === "undefined") {
    return "none";
  }
  try {
    const match = document.cookie.match(AUTH_HINT_COOKIE_PATTERN);
    if (match?.[1] === "personal" || match?.[1] === "corporate") {
      return match[1];
    }
    return "none";
  } catch {
    return "none";
  }
}

/**
 * Writes the non-PII `masar_auth_hint` session cookie (no Max-Age) and mirrors
 * it onto `document.documentElement.dataset.authHint`.
 */
export function writeAuthHintCookie(hint: ActiveAuthHint): void {
  if (typeof document === "undefined") {
    return;
  }
  try {
    const secure = isHttpsProtocol() ? "; Secure" : "";
    document.cookie = `${AUTH_HINT_COOKIE_NAME}=${hint}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie write failures in restricted environments.
  }
  applyAuthHintDataset(hint);
  notifyListeners();
}

/**
 * Clears the `masar_auth_hint` cookie and removes `data-auth-hint` from `<html>`.
 */
export function clearAuthHintCookie(): void {
  if (typeof document === "undefined") {
    return;
  }
  try {
    const secure = isHttpsProtocol() ? "; Secure" : "";
    document.cookie = `${AUTH_HINT_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie clear failures in restricted environments.
  }
  applyAuthHintDataset("none");
  notifyListeners();
}

/**
 * Synchronizes the non-PII auth hint cookie and `data-auth-hint` attribute
 * with the resolved session user (`null` clears the hint).
 */
export function syncAuthHint(
  user: Pick<AuthUser, "memberships"> | null,
): AuthHint {
  if (!user) {
    clearAuthHintCookie();
    return "none";
  }
  const hint: ActiveAuthHint =
    user.memberships.length > 0 ? "corporate" : "personal";
  writeAuthHintCookie(hint);
  return hint;
}
