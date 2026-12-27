// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AuthSessionProvider,
  useAuthSession,
} from "@/features/auth/session-context";
import type {
  GetAccountProfileResponse,
  UpdateAccountProfileResponse,
} from "@/lib/api/account";
import type { AuthUser } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import {
  AccountProfileProvider,
  useAccountProfile,
} from "./account-profile-context";

const {
  mockGetMe,
  mockLogout,
  mockGetAccountProfile,
  mockUpdateAccountProfile,
  mockReplace,
  mockRouter,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockGetMe: vi.fn(),
    mockLogout: vi.fn(),
    mockGetAccountProfile: vi.fn(),
    mockUpdateAccountProfile: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
  };
});

vi.mock("@/lib/api/auth", () => ({
  getMe: mockGetMe,
  logout: mockLogout,
}));

vi.mock("@/lib/api/account", () => ({
  getAccountProfile: mockGetAccountProfile,
  updateAccountProfile: mockUpdateAccountProfile,
}));

vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => mockRouter,
}));

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const USER_A: AuthUser = {
  id: "usr_a",
  email: "user-a@example.com",
  fullName: "Nour Hassan",
  phone: "+201001234567",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [],
};

const USER_B: AuthUser = {
  id: "usr_b",
  email: "user-b@example.com",
  fullName: "Omar Ali",
  phone: "+201112223333",
  emailVerified: true,
  emailVerifiedAt: "2026-11-02T09:00:00.000Z",
  createdAt: "2026-11-02T09:00:00.000Z",
  memberships: [],
};

function makeProfileResponse(
  user: AuthUser,
  overrides: Partial<GetAccountProfileResponse["profile"]> = {},
): GetAccountProfileResponse {
  return {
    profile: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      emailVerified: user.emailVerified,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      hasPassword: true,
      googleLinked: false,
      signInMethods: [
        { id: "email-password", linked: true },
        { id: "google", linked: false },
      ],
      memberships: [],
      ...overrides,
    },
    summary: {
      totalBookings: 2,
      upcomingBookings: 1,
      completedBookings: 1,
      cancelledBookings: 0,
    },
  };
}

function Harness() {
  const session = useAuthSession();
  const account = useAccountProfile();

  return (
    <div>
      <span data-testid="session-status">{session.status}</span>
      <span data-testid="session-user-id">{session.user?.id ?? "none"}</span>
      <span data-testid="session-user-name">
        {session.user?.fullName ?? "none"}
      </span>
      <span data-testid="profile-status">{account.status}</span>
      <span data-testid="profile-name">
        {account.profile?.fullName ?? "none"}
      </span>
      <button
        type="button"
        onClick={() => {
          void account
            .saveProfile({ fullName: "Nour Updated", phone: "+201009998888" })
            .catch(() => {});
        }}
      >
        Save
      </button>
      <button
        type="button"
        onClick={() => {
          void session.signOut();
        }}
      >
        Sign out
      </button>
      <button
        type="button"
        onClick={() => {
          session.setAuthenticatedUser(USER_B);
        }}
      >
        Switch to B
      </button>
    </div>
  );
}

beforeEach(() => {
  mockGetMe.mockReset();
  mockLogout.mockReset();
  mockGetAccountProfile.mockReset();
  mockUpdateAccountProfile.mockReset();
  mockReplace.mockClear();

  mockGetMe.mockResolvedValue({ user: USER_A });
  mockLogout.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AccountProfileProvider session sync and race guards (M1 & M2)", () => {
  it("syncs global AuthSessionContext on saveProfile without refetching GET /account/profile (M2)", async () => {
    mockGetAccountProfile.mockResolvedValue(makeProfileResponse(USER_A));
    mockUpdateAccountProfile.mockResolvedValue({
      profile: makeProfileResponse(USER_A, {
        fullName: "Nour Updated",
        phone: "+201009998888",
      }).profile,
    } satisfies UpdateAccountProfileResponse);

    render(
      <AuthSessionProvider>
        <AccountProfileProvider>
          <Harness />
        </AccountProfileProvider>
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("session-status")).toHaveTextContent(
        "authenticated",
      );
      expect(screen.getByTestId("profile-status")).toHaveTextContent("ready");
    });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.getByTestId("profile-name")).toHaveTextContent(
        "Nour Updated",
      );
      expect(screen.getByTestId("session-user-name")).toHaveTextContent(
        "Nour Updated",
      );
    });

    expect(mockGetAccountProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateAccountProfile).toHaveBeenCalledTimes(1);
  });

  it("does not resurrect a signed-out session when PATCH resolves after signOut (M1)", async () => {
    const deferredPatch = createDeferred<UpdateAccountProfileResponse>();
    mockGetAccountProfile.mockResolvedValue(makeProfileResponse(USER_A));
    mockUpdateAccountProfile.mockReturnValueOnce(deferredPatch.promise);

    render(
      <AuthSessionProvider>
        <AccountProfileProvider>
          <Harness />
        </AccountProfileProvider>
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("session-status")).toHaveTextContent(
        "authenticated",
      );
      expect(screen.getByTestId("profile-status")).toHaveTextContent("ready");
    });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(screen.getByTestId("session-status")).toHaveTextContent(
        "unauthenticated",
      );
    });

    await act(async () => {
      deferredPatch.resolve({
        profile: makeProfileResponse(USER_A, {
          fullName: "Nour Updated",
          phone: "+201009998888",
        }).profile,
      });
      await deferredPatch.promise;
    });

    expect(screen.getByTestId("session-status")).toHaveTextContent(
      "unauthenticated",
    );
    expect(screen.getByTestId("session-user-id")).toHaveTextContent("none");
  });

  it("does not overwrite a newly switched account when User A PATCH resolves late (M1)", async () => {
    const deferredPatch = createDeferred<UpdateAccountProfileResponse>();
    mockGetAccountProfile.mockResolvedValue(makeProfileResponse(USER_A));
    mockUpdateAccountProfile.mockReturnValueOnce(deferredPatch.promise);

    render(
      <AuthSessionProvider>
        <AccountProfileProvider>
          <Harness />
        </AccountProfileProvider>
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("session-user-id")).toHaveTextContent("usr_a");
      expect(screen.getByTestId("profile-status")).toHaveTextContent("ready");
    });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Switch to B" }));

    await waitFor(() => {
      expect(screen.getByTestId("session-user-id")).toHaveTextContent("usr_b");
      expect(screen.getByTestId("session-user-name")).toHaveTextContent(
        "Omar Ali",
      );
    });

    await act(async () => {
      deferredPatch.resolve({
        profile: makeProfileResponse(USER_A, {
          fullName: "Nour Updated",
          phone: "+201009998888",
        }).profile,
      });
      await deferredPatch.promise;
    });

    expect(screen.getByTestId("session-user-id")).toHaveTextContent("usr_b");
    expect(screen.getByTestId("session-user-name")).toHaveTextContent(
      "Omar Ali",
    );
  });

  it("does not clear User B session or redirect on a late 401 from User A profile fetch (M1)", async () => {
    const deferredGet = createDeferred<GetAccountProfileResponse>();
    mockGetAccountProfile.mockReturnValueOnce(deferredGet.promise);

    render(
      <AuthSessionProvider>
        <AccountProfileProvider>
          <Harness />
        </AccountProfileProvider>
      </AuthSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("session-user-id")).toHaveTextContent("usr_a");
      expect(mockGetAccountProfile).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Switch to B" }));

    await waitFor(() => {
      expect(screen.getByTestId("session-user-id")).toHaveTextContent("usr_b");
    });

    await act(async () => {
      deferredGet.reject(
        new ApiClientError({
          statusCode: 401,
          code: "UNAUTHORIZED",
          message: "Expired session for User A",
        }),
      );
      await deferredGet.promise.catch(() => {});
    });

    expect(screen.getByTestId("session-status")).toHaveTextContent(
      "authenticated",
    );
    expect(screen.getByTestId("session-user-id")).toHaveTextContent("usr_b");
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
