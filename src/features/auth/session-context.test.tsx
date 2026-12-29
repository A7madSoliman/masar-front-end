// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/api/auth";
import { AuthSessionProvider, useAuthSession } from "./session-context";

const corporateUser: AuthUser = {
  id: "usr_corp_1",
  email: "layla@nukhba.example",
  fullName: "Layla Mansour",
  phone: "+201001112201",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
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
};

function SessionProbe() {
  const {
    user,
    status,
    hasCorporateAccess,
    memberships,
    signOut,
    signOutError,
    setAuthenticatedUser,
  } = useAuthSession();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="email">{user?.email ?? "none"}</span>
      <span data-testid="corporate">{String(hasCorporateAccess)}</span>
      <span data-testid="count">{memberships.length}</span>
      <span data-testid="sign-out-error">{String(Boolean(signOutError))}</span>
      <button type="button" onClick={() => void signOut()}>
        sign-out
      </button>
      <button type="button" onClick={() => setAuthenticatedUser(corporateUser)}>
        login-corp
      </button>
    </div>
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AuthSessionProvider", () => {
  it("hydrates Single Identity user and corporate memberships from GET /api/v1/auth/me", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { user: corporateUser } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: "success",
          data: { message: "Signed out successfully" },
        }),
      );

    render(
      <AuthSessionProvider>
        <SessionProbe />
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });
    expect(screen.getByTestId("email")).toHaveTextContent(
      "layla@nukhba.example",
    );
    expect(screen.getByTestId("corporate")).toHaveTextContent("true");
    expect(screen.getByTestId("count")).toHaveTextContent("1");
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/auth\/me$/),
      expect.objectContaining({ credentials: "include", method: "GET" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "sign-out" }));
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    });
    expect(screen.getByTestId("email")).toHaveTextContent("none");
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/auth\/logout$/),
      expect.objectContaining({ credentials: "include", method: "POST" }),
    );
  });

  it("handles 401 and network failures silently as unauthenticated without console errors", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: { code: "UNAUTHORIZED", message: "Authentication required" },
        },
        401,
      ),
    );

    render(
      <AuthSessionProvider>
        <SessionProbe />
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    });
    expect(screen.getByTestId("email")).toHaveTextContent("none");
    expect(screen.getByTestId("corporate")).toHaveTextContent("false");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("keeps the session active and exposes signOutError when logout fails", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { user: corporateUser } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            status: "fail",
            data: { code: "NETWORK_ERROR", message: "Logout failed" },
          },
          500,
        ),
      );

    render(
      <AuthSessionProvider>
        <SessionProbe />
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });

    fireEvent.click(screen.getByRole("button", { name: "sign-out" }));

    await waitFor(() => {
      expect(screen.getByTestId("sign-out-error")).toHaveTextContent("true");
    });
    expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    expect(screen.getByTestId("email")).toHaveTextContent(
      "layla@nukhba.example",
    );
  });

  it("clears any preserved corporate invite token on successful sign-out", async () => {
    const { INVITE_TOKEN_STORAGE_KEY, saveInviteToken } =
      await import("@/lib/auth/invite-handoff");
    saveInviteToken("f".repeat(64));

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { user: corporateUser } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: "success",
          data: { message: "Signed out successfully" },
        }),
      );

    render(
      <AuthSessionProvider>
        <SessionProbe />
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });

    fireEvent.click(screen.getByRole("button", { name: "sign-out" }));
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    });
    expect(window.sessionStorage.getItem(INVITE_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it("prevents a slow mount /me 401 from wiping a newer login", async () => {
    let rejectMe!: (err: unknown) => void;
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(
      () =>
        new Promise<Response>((_, reject) => {
          rejectMe = reject;
        }),
    );

    render(
      <AuthSessionProvider>
        <SessionProbe />
      </AuthSessionProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "login-corp" }));
    expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    expect(screen.getByTestId("email")).toHaveTextContent(
      "layla@nukhba.example",
    );

    // Resolve the stale in-flight /me with a 401 error after the fresh login.
    rejectMe(new Error("late 401"));

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
      expect(screen.getByTestId("email")).toHaveTextContent(
        "layla@nukhba.example",
      );
    });
  });
});
