export const INVITE_TOKEN_STORAGE_KEY = "masar.corporateInviteToken";
const INVITE_TOKEN_PATTERN = /^[0-9a-f]{64}$/i;

export function isValidInviteToken(token: string): boolean {
  return INVITE_TOKEN_PATTERN.test(token.trim());
}

/**
 * Stores a validated 64-hex corporate invite token in sessionStorage ONLY for
 * a logged-out cold-link handoff across Sign In / Sign Up. Never uses localStorage.
 */
export function saveInviteToken(token: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const normalized = token.trim();
  if (!isValidInviteToken(normalized)) {
    return false;
  }
  try {
    window.sessionStorage.setItem(INVITE_TOKEN_STORAGE_KEY, normalized);
    return true;
  } catch {
    return false;
  }
}

export function readInviteToken(): string {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    const raw = window.sessionStorage.getItem(INVITE_TOKEN_STORAGE_KEY);
    const normalized = raw?.trim() ?? "";
    if (!normalized) {
      return "";
    }
    if (!isValidInviteToken(normalized)) {
      window.sessionStorage.removeItem(INVITE_TOKEN_STORAGE_KEY);
      return "";
    }
    return normalized;
  } catch {
    return "";
  }
}

export function clearInviteToken(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.removeItem(INVITE_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}
