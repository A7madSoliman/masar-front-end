// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  AUTH_HINT_COOKIE_NAME,
  AUTH_HINT_INLINE_SCRIPT,
  clearAuthHintCookie,
  readAuthHintCookie,
  subscribeAuthHint,
  syncAuthHint,
  writeAuthHintCookie,
} from "./auth-hint";

describe("auth-hint cookie helper", () => {
  it("returns 'none' when cookie is absent or contains invalid/partial values", () => {
    expect(readAuthHintCookie()).toBe("none");

    document.cookie = `${AUTH_HINT_COOKIE_NAME}=admin; Path=/`;
    expect(readAuthHintCookie()).toBe("none");

    document.cookie = `${AUTH_HINT_COOKIE_NAME}=personal_extra; Path=/`;
    expect(readAuthHintCookie()).toBe("none");

    document.cookie = `${AUTH_HINT_COOKIE_NAME}=; Max-Age=0; Path=/`;
    document.cookie = "other_masar_auth_hint=corporate; Path=/";
    expect(readAuthHintCookie()).toBe("none");
    document.cookie = "other_masar_auth_hint=; Max-Age=0; Path=/";
  });

  it("writes, reads, clears, and mirrors dataset.authHint while notifying subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAuthHint(listener);

    writeAuthHintCookie("personal");
    expect(readAuthHintCookie()).toBe("personal");
    expect(document.documentElement.dataset.authHint).toBe("personal");
    expect(listener).toHaveBeenCalledTimes(1);

    writeAuthHintCookie("corporate");
    expect(readAuthHintCookie()).toBe("corporate");
    expect(document.documentElement.dataset.authHint).toBe("corporate");
    expect(listener).toHaveBeenCalledTimes(2);

    clearAuthHintCookie();
    expect(readAuthHintCookie()).toBe("none");
    expect(document.documentElement.dataset.authHint).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    writeAuthHintCookie("personal");
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("syncs personal, corporate, and null users without touching Web Storage", () => {
    expect(syncAuthHint({ memberships: [] })).toBe("personal");
    expect(readAuthHintCookie()).toBe("personal");
    expect(document.documentElement.dataset.authHint).toBe("personal");

    expect(
      syncAuthHint({
        memberships: [
          {
            memberId: "mem_1",
            organizationId: "org_1",
            organizationName: "Nukhba Executive Group",
            role: "admin",
            status: "active",
            joinedAt: "2026-11-01T09:00:00.000Z",
          },
        ],
      }),
    ).toBe("corporate");
    expect(readAuthHintCookie()).toBe("corporate");
    expect(document.documentElement.dataset.authHint).toBe("corporate");

    expect(syncAuthHint(null)).toBe("none");
    expect(readAuthHintCookie()).toBe("none");
    expect(document.documentElement.dataset.authHint).toBeUndefined();

    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("inline pre-hydration script mirrors valid cookie values and removes invalid/missing hints", () => {
    const runInlineScript = new Function(AUTH_HINT_INLINE_SCRIPT);

    document.cookie = `${AUTH_HINT_COOKIE_NAME}=personal; Path=/`;
    runInlineScript();
    expect(document.documentElement.dataset.authHint).toBe("personal");

    document.cookie = `${AUTH_HINT_COOKIE_NAME}=corporate; Path=/`;
    runInlineScript();
    expect(document.documentElement.dataset.authHint).toBe("corporate");

    document.cookie = `${AUTH_HINT_COOKIE_NAME}=malicious; Path=/`;
    runInlineScript();
    expect(document.documentElement.dataset.authHint).toBeUndefined();

    document.documentElement.dataset.authHint = "corporate";
    document.cookie = `${AUTH_HINT_COOKIE_NAME}=; Max-Age=0; Path=/`;
    runInlineScript();
    expect(document.documentElement.dataset.authHint).toBeUndefined();
  });
});
