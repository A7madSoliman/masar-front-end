import type { AuthUser } from "@/lib/api/auth";
import {
  isSafeAuthReturnPath,
  sanitizeAuthReturnPath,
  type SafeAuthReturnPath,
} from "./return-path";

/**
 * Resolves the post-authentication destination:
 * 1. A validated same-origin internal `returnPath` (raw locale-prefixed `?next=`
 *    or already-sanitized locale-less target) always wins.
 * 2. Corporate members (including the shared demo account) land on `/dashboard`.
 * 3. Personal-only accounts land on `/account`.
 */
export function resolvePostLoginDestination(
  user: Pick<AuthUser, "memberships"> | null | undefined,
  returnPath?: string | null,
): SafeAuthReturnPath {
  if (isSafeAuthReturnPath(returnPath)) {
    return returnPath;
  }

  const sanitized = sanitizeAuthReturnPath(returnPath);
  if (sanitized) {
    return sanitized;
  }

  return (user?.memberships.length ?? 0) > 0 ? "/dashboard" : "/account";
}
