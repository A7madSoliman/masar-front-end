// @vitest-environment jsdom

import type * as BookingModule from "@/features/booking";
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ar from "../../../../messages/ar.json";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { ApiClientError } from "@/lib/api/client";
import type { PersonalProfile } from "../model/profile";
import { AccountProfile, type AccountProfileData } from "./account-profile";
import {
  AccountProfileProvider,
  useAccountProfile,
} from "./account-profile-context";

const {
  mockClearBookingHandoff,
  mockReplace,
  mockRouter,
  mockUpdateAccountProfile,
  mockChangeAccountPassword,
  mockSetAuthenticatedUser,
  mockSignOut,
  mockAuthState,
} = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    mockClearBookingHandoff: vi.fn(),
    mockReplace: replace,
    mockRouter: { replace },
    mockUpdateAccountProfile: vi.fn(),
    mockChangeAccountPassword: vi.fn(),
    mockSetAuthenticatedUser: vi.fn(),
    mockSignOut: vi.fn().mockResolvedValue(true),
    mockAuthState: { signOutError: false },
  };
});

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return { ...actual, clearBookingHandoff: mockClearBookingHandoff };
});

vi.mock("@/features/auth/session-context", () => ({
  useOptionalAuthSession: () => ({
    user: {
      id: "usr_1",
      email: "nour@example.com",
      fullName: "Nour Hassan",
      phone: "+201001234567",
      emailVerified: true,
      emailVerifiedAt: "2026-11-01T09:00:00.000Z",
      createdAt: "2026-11-01T09:00:00.000Z",
      memberships: [],
    },
    status: "authenticated",
    memberships: [],
    hasCorporateAccess: false,
    setAuthenticatedUser: mockSetAuthenticatedUser,
    refreshSession: vi.fn(),
    signOut: mockSignOut,
    signOutError: mockAuthState.signOutError,
  }),
}));

vi.mock("@/lib/api/account", () => ({
  getAccountProfile: vi.fn(),
  updateAccountProfile: mockUpdateAccountProfile,
  changeAccountPassword: mockChangeAccountPassword,
}));

vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => mockRouter,
}));

const labels = en.account;
const copy = labels.profile;
const passwordCopy = copy.password;

const BASE_PROFILE: PersonalProfile = {
  id: "usr_1",
  fullName: "Nour Hassan",
  phone: "+201001234567",
  email: "nour@example.com",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  hasPassword: true,
  googleLinked: false,
  signInMethods: [
    { id: "email-password", linked: true },
    { id: "google", linked: false },
  ],
  memberships: [],
};

beforeEach(() => {
  mockClearBookingHandoff.mockClear();
  mockReplace.mockClear();
  mockUpdateAccountProfile.mockReset();
  mockChangeAccountPassword.mockReset();
  mockSetAuthenticatedUser.mockClear();
  mockSignOut.mockReset();
  mockSignOut.mockResolvedValue(true);
  mockAuthState.signOutError = false;
});

function ProfileProbe() {
  const { profile } = useAccountProfile();
  return (
    <div data-profile-probe>
      {profile?.fullName}|{profile?.phone ?? "null"}|{profile?.email}
    </div>
  );
}

function renderProfile({
  data,
  initialProfile = BASE_PROFILE,
}: {
  data?: AccountProfileData;
  initialProfile?: PersonalProfile;
} = {}) {
  return render(
    <AccountProfileProvider initialProfile={initialProfile}>
      <AccountProfile labels={labels} passwordLabels={en.auth} data={data} />
      <ProfileProbe />
    </AccountProfileProvider>,
  );
}

function inputData<T extends HTMLElement>(selector: string) {
  return document.querySelector(selector) as T;
}

function fill(element: HTMLInputElement, value: string) {
  fireEvent.change(element, { target: { value } });
}

describe("AccountProfile", () => {
  it("renders live profile with conditional verified badge and boolean sign-in methods", () => {
    const { container } = renderProfile();

    expect(container.querySelector("[data-account-preview-note]")).toBeNull();
    expect(inputData<HTMLInputElement>("[data-profile-full-name]")).toHaveValue(
      "Nour Hassan",
    );
    expect(inputData<HTMLInputElement>("[data-profile-phone]")).toHaveValue(
      "01001234567",
    );
    expect(
      screen.getByRole("combobox", { name: copy.profileCard.countryCode }),
    ).toHaveValue("+20");
    expect(
      inputData<HTMLInputElement>("[data-profile-phone]"),
    ).not.toHaveAttribute("required");
    expect(
      container.querySelector("[data-profile-email-verified]"),
    ).toHaveTextContent(copy.profileCard.verified);
    expect(
      container.querySelector("[data-profile-email-unverified]"),
    ).toBeNull();
    expect(
      container.querySelector("[data-profile-method='email-password']"),
    ).toHaveTextContent(copy.securityCard.methods.connected);
    expect(
      container.querySelector("[data-profile-method='google']"),
    ).toHaveTextContent(copy.securityCard.methods.notConnected);
  });

  it("keeps the account email read-only, clearly explained, and never included in PATCH payloads", async () => {
    mockUpdateAccountProfile.mockResolvedValueOnce({
      profile: {
        ...BASE_PROFILE,
        fullName: "Nour Updated",
        createdAt: "2026-11-01T09:00:00.000Z",
      },
    });

    const { container } = renderProfile();
    const email = inputData<HTMLInputElement>("[data-profile-email]");
    expect(email).toHaveValue(BASE_PROFILE.email);
    expect(email).toHaveAttribute("readonly");
    expect(email).toHaveAttribute("aria-readonly", "true");
    expect(
      screen.getByText(copy.profileCard.singleIdentityNotice),
    ).toBeVisible();
    // Email immutability copy must not imply it can be changed elsewhere
    expect(en.account.profile.profileCard.singleIdentityNotice).not.toContain(
      "here",
    );
    expect(ar.account.profile.profileCard.singleIdentityNotice).not.toContain(
      "من هنا",
    );
    expect(fr.account.profile.profileCard.singleIdentityNotice).not.toContain(
      "ici",
    );

    fill(
      inputData<HTMLInputElement>("[data-profile-full-name]"),
      "Nour Updated",
    );
    fireEvent.click(
      screen.getByRole("button", { name: copy.profileCard.save }),
    );

    await waitFor(() => {
      expect(mockUpdateAccountProfile).toHaveBeenCalledTimes(1);
    });
    const payload = mockUpdateAccountProfile.mock.calls[0]![0] as Record<
      string,
      unknown
    >;
    expect(payload.fullName).toBe("Nour Updated");
    expect(payload).not.toHaveProperty("email");
    expect(
      container.querySelector("[data-account-greeting], [data-profile-probe]"),
    ).toBeTruthy();
  });

  it("rejects names with code or special symbols inline before calling PATCH", () => {
    const { container } = renderProfile();
    fill(
      inputData<HTMLInputElement>("[data-profile-full-name]"),
      "<script>alert(1)</script>",
    );
    fireEvent.click(
      screen.getByRole("button", { name: copy.profileCard.save }),
    );

    expect(mockUpdateAccountProfile).not.toHaveBeenCalled();
    const error = container.querySelector(
      "[data-profile-card='information'] [role='alert']",
    );
    expect(error).toHaveTextContent(
      copy.profileCard.errors.fullNameInvalidChars,
    );
    expect(document.activeElement).toBe(
      inputData<HTMLInputElement>("[data-profile-full-name]"),
    );
  });

  it("renders neutral Unverified badge when emailVerified is false and OAuth-only notice when hasPassword is false", () => {
    const oauthProfile: PersonalProfile = {
      ...BASE_PROFILE,
      phone: null,
      emailVerified: false,
      emailVerifiedAt: null,
      hasPassword: false,
      googleLinked: true,
      signInMethods: [
        { id: "email-password", linked: false },
        { id: "google", linked: true },
      ],
    };

    const { container } = renderProfile({ initialProfile: oauthProfile });

    expect(container.querySelector("[data-profile-email-verified]")).toBeNull();
    expect(
      container.querySelector("[data-profile-email-unverified]"),
    ).toHaveTextContent(copy.profileCard.unverified);
    expect(
      container.querySelector("[data-profile-password-oauth-only]"),
    ).toHaveTextContent(passwordCopy.oauthOnlyTitle);
    expect(
      container.querySelector("[data-profile-current-password]"),
    ).toBeNull();
  });

  it("allows phone-less users to save fullName without phone and supports clearing an existing phone", async () => {
    mockUpdateAccountProfile.mockResolvedValueOnce({
      profile: {
        ...BASE_PROFILE,
        fullName: "Nour Updated",
        phone: null,
        createdAt: "2026-11-01T09:00:00.000Z",
      },
    });

    const { container } = renderProfile();
    fill(
      inputData<HTMLInputElement>("[data-profile-full-name]"),
      "Nour Updated",
    );
    fill(inputData<HTMLInputElement>("[data-profile-phone]"), "");
    fireEvent.click(
      screen.getByRole("button", { name: copy.profileCard.save }),
    );

    await waitFor(() => {
      expect(mockUpdateAccountProfile).toHaveBeenCalledWith({
        fullName: "Nour Updated",
        phone: null,
      });
      expect(
        container.querySelector("[data-profile-save-status]"),
      ).toHaveTextContent(copy.profileCard.saved);
    });
    expect(mockSetAuthenticatedUser).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: "Nour Updated", phone: null }),
    );
  });

  it("surfaces fields._form validation errors on PATCH /profile", async () => {
    mockUpdateAccountProfile.mockRejectedValueOnce(
      new ApiClientError({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "At least one editable profile field is required",
        fieldErrors: { _form: ["At least one editable profile field"] },
      }),
    );

    const { container } = renderProfile();
    fireEvent.click(
      screen.getByRole("button", { name: copy.profileCard.save }),
    );

    await waitFor(() => {
      expect(
        container.querySelector("[data-profile-form-error]"),
      ).toHaveTextContent(copy.profileCard.errors.formValidation);
    });
  });

  it("submits password change and maps 400 wrong password, 409 CAS, and 429 rate limit cleanly", async () => {
    mockChangeAccountPassword
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          code: "INVALID_CURRENT_PASSWORD",
          message: "Current password is incorrect",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 409,
          code: "PASSWORD_CHANGED_CONCURRENTLY",
          message: "Concurrent update",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many attempts",
        }),
      )
      .mockResolvedValueOnce({ message: "Password updated successfully" });

    const { container } = renderProfile();
    const current = inputData<HTMLInputElement>(
      "[data-profile-current-password]",
    );
    const next = inputData<HTMLInputElement>("[data-profile-new-password]");
    const confirm = inputData<HTMLInputElement>(
      "[data-profile-confirm-password]",
    );
    const submit = screen.getByRole("button", { name: passwordCopy.submit });

    fill(current, "OldPassword1!");
    fill(next, "NewPassword2!");
    fill(confirm, "NewPassword2!");

    // 1. 400 wrong current password -> inline error on currentPassword
    fireEvent.click(submit);
    await waitFor(() => {
      expect(
        screen.getByText(passwordCopy.errors.wrongCurrentPassword),
      ).toBeVisible();
    });

    // 2. 409 concurrent CAS conflict
    fireEvent.click(submit);
    await waitFor(() => {
      expect(
        container.querySelector("[data-profile-password-error]"),
      ).toHaveTextContent(passwordCopy.errors.concurrentChange);
    });

    // 3. 429 rate limit
    fireEvent.click(submit);
    await waitFor(() => {
      expect(
        container.querySelector("[data-profile-password-error]"),
      ).toHaveTextContent(passwordCopy.errors.rateLimited);
    });

    // 4. 200 success clears inputs
    fireEvent.click(submit);
    await waitFor(() => {
      expect(
        container.querySelector("[data-profile-password-status]"),
      ).toHaveTextContent(passwordCopy.saved);
    });
    expect(current).toHaveValue("");
    expect(next).toHaveValue("");
    expect(confirm).toHaveValue("");
  });

  it("renders clean loading and error states", () => {
    const loadingView = renderProfile({ data: { status: "loading" } });
    expect(screen.getByRole("status")).toHaveTextContent(copy.loading);
    loadingView.unmount();

    renderProfile({ data: { status: "error" } });
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorTitle);
  });

  it("renders localized Arabic sign-out failure alert and stays on profile when signOut fails", async () => {
    mockSignOut.mockResolvedValueOnce(false);
    mockAuthState.signOutError = true;
    render(
      <AccountProfileProvider initialProfile={BASE_PROFILE}>
        <AccountProfile
          labels={{ profile: ar.account.profile }}
          passwordLabels={{
            show: ar.auth.show,
            hide: ar.auth.hide,
            errors: { signOutFailed: ar.auth.errors.signOutFailed },
          }}
        />
      </AccountProfileProvider>,
    );

    fireEvent.click(
      document.querySelector("[data-profile-sign-out]") as HTMLElement,
    );
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      ar.auth.errors.signOutFailed,
    );
  });
});
