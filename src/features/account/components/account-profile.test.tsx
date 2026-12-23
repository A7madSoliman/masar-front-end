// @vitest-environment jsdom

import type * as BookingModule from "@/features/booking";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { AccountProfile, type AccountProfileData } from "./account-profile";
import {
  AccountProfileProvider,
  useAccountProfile,
} from "./account-profile-context";
import { PERSONAL_PROFILE, type PersonalProfile } from "../model/profile";

const { mockClearBookingHandoff, mockPush } = vi.hoisted(() => ({
  mockClearBookingHandoff: vi.fn(),
  mockPush: vi.fn(),
}));

vi.mock("@/features/booking", async (importOriginal) => {
  const actual = await importOriginal<typeof BookingModule>();
  return { ...actual, clearBookingHandoff: mockClearBookingHandoff };
});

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
  useRouter: () => ({ push: mockPush }),
}));

const labels = en.account;
const copy = labels.profile;
const passwordCopy = copy.password;

beforeEach(() => {
  mockClearBookingHandoff.mockClear();
  mockPush.mockClear();
});

function ProfileProbe() {
  const { profile } = useAccountProfile();
  return (
    <div data-profile-probe>
      {profile.fullName}|{profile.phone}|{profile.email}|
      {String(profile.emailVerified)}|{profile.signInMethods.length}
    </div>
  );
}

function renderProfile({
  data,
  initialProfile,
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
  it("renders the profile and account security cards with verified read-only identity data", () => {
    const { container } = renderProfile();

    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(screen.getByText(copy.eyebrow)).toBeVisible();
    expect(screen.getByText(copy.description)).toBeVisible();
    expect(
      container.querySelector("[data-account-preview-note]"),
    ).toHaveTextContent(copy.simulationNote);
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: copy.profileCard.title,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: copy.securityCard.title,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("form", { name: copy.profileCard.title }),
    ).toBeVisible();
    expect(
      screen.getByRole("form", { name: passwordCopy.title }),
    ).toBeVisible();

    const fullName = screen.getByLabelText(
      new RegExp(`^${copy.profileCard.fullName}`),
    ) as HTMLInputElement;
    expect(fullName).toHaveValue("Tarek El-Masry");
    expect(fullName).toHaveAttribute("required");
    expect(fullName).toHaveAttribute("autocomplete", "name");
    expect(fullName).not.toHaveAttribute("name");

    const phone = screen.getByLabelText(
      new RegExp(`^${copy.profileCard.phone}`),
    ) as HTMLInputElement;
    expect(phone).toHaveValue("+20 100 123 4567");
    expect(phone).toHaveAttribute("type", "tel");
    expect(phone).toHaveAttribute("dir", "ltr");
    expect(phone).toHaveAttribute("required");
    expect(phone).toHaveAttribute("autocomplete", "tel");
    expect(phone).not.toHaveAttribute("name");

    const email = screen.getByLabelText(
      new RegExp(`^${copy.profileCard.email}`),
    ) as HTMLInputElement;
    expect(email).toHaveValue("tarek.elmasry@example.com");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("dir", "ltr");
    expect(email).toHaveAttribute("readonly");
    expect(email).not.toHaveAttribute("name");
    expect(
      container.querySelector("[data-profile-email-verified]"),
    ).toHaveTextContent(copy.profileCard.verified);
    expect(
      container.querySelector("[data-profile-single-identity-note]"),
    ).toHaveTextContent("Single Identity");
    expect(
      container.querySelector("[data-profile-single-identity-note]"),
    ).toHaveTextContent(copy.profileCard.singleIdentityNotice);

    expect(container.querySelectorAll("form [name]")).toHaveLength(0);

    const emailPassword = container.querySelector(
      "[data-profile-method='email-password']",
    ) as HTMLElement;
    expect(emailPassword).toHaveTextContent(
      copy.securityCard.methods.emailPassword,
    );
    expect(emailPassword).toHaveTextContent(
      copy.securityCard.methods.emailPasswordStatus,
    );
    const google = container.querySelector(
      "[data-profile-method='google']",
    ) as HTMLElement;
    expect(google).toHaveTextContent(copy.securityCard.methods.google);
    expect(google).toHaveTextContent(copy.securityCard.methods.googleStatus);
    expect(
      screen.getByText(copy.securityCard.methodsPreviewNote),
    ).toBeVisible();

    const currentPassword = screen.getByLabelText(
      new RegExp(`^${passwordCopy.currentPassword}`),
    ) as HTMLInputElement;
    expect(currentPassword).toHaveAttribute("type", "password");
    expect(currentPassword).toHaveAttribute("autocomplete", "current-password");
    expect(currentPassword).not.toHaveAttribute("name");
    expect(currentPassword).toBeRequired();
    expect(currentPassword).toHaveAttribute("aria-required", "true");

    const newPassword = screen.getByLabelText(
      new RegExp(`^${passwordCopy.newPassword}`),
    ) as HTMLInputElement;
    expect(newPassword).toHaveAttribute("type", "password");
    expect(newPassword).toHaveAttribute("autocomplete", "new-password");
    expect(newPassword).not.toHaveAttribute("name");
    expect(screen.getByText(passwordCopy.newPasswordHint)).toBeVisible();
    expect(newPassword).toHaveAttribute(
      "aria-describedby",
      expect.stringContaining(`${newPassword.id}-hint`),
    );

    const confirmPassword = screen.getByLabelText(
      new RegExp(`^${passwordCopy.confirmPassword}`),
    ) as HTMLInputElement;
    expect(confirmPassword).toHaveAttribute("type", "password");
    expect(confirmPassword).toHaveAttribute("autocomplete", "new-password");
    expect(confirmPassword).not.toHaveAttribute("name");

    expect(
      screen.getByRole("link", { name: copy.actions.resetPassword }),
    ).toHaveAttribute("href", "/forgot-password");
    expect(
      screen.getByRole("button", { name: copy.actions.signOut }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: copy.profileCard.save }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: passwordCopy.submit }),
    ).toBeVisible();
    expect(container).not.toHaveTextContent(
      /Nukhba|Corporate admin|Corporate employee|Nadia Rashed/,
    );
  });

  it("keeps the verified email read-only even when changed programmatically", () => {
    const { container } = renderProfile();
    const email = inputData<HTMLInputElement>("[data-profile-email]");

    fill(email, "attacker@example.com");

    expect(email).toHaveValue("tarek.elmasry@example.com");
    expect(container.querySelector("[data-profile-probe]")).toHaveTextContent(
      "tarek.elmasry@example.com",
    );
  });

  it("validates profile fields, focuses the first invalid field and updates the in-memory context on save", () => {
    const { container } = renderProfile();
    const fullName = inputData<HTMLInputElement>("[data-profile-full-name]");
    const phone = inputData<HTMLInputElement>("[data-profile-phone]");
    const save = screen.getByRole("button", { name: copy.profileCard.save });

    fill(fullName, "");
    fill(phone, "abc");
    fireEvent.click(save);

    expect(
      screen.getByText(copy.profileCard.errors.fullNameRequired),
    ).toBeVisible();
    expect(
      screen.getByText(copy.profileCard.errors.phoneInvalid),
    ).toBeVisible();
    expect(fullName).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(fullName).toHaveAttribute(
      "aria-describedby",
      expect.stringContaining(`${fullName.id}-error`),
    );
    expect(phone).toHaveAttribute(
      "aria-describedby",
      expect.stringContaining(`${phone.id}-error`),
    );
    expect(fullName).toHaveFocus();
    expect(
      container.querySelector("[data-profile-save-status]"),
    ).toBeEmptyDOMElement();
    expect(container.querySelector("[data-profile-probe]")).toHaveTextContent(
      "Tarek El-Masry|+20 100 123 4567",
    );

    fill(fullName, "A");
    fill(phone, "1001234567");
    fireEvent.click(save);

    expect(
      screen.getByText(copy.profileCard.errors.fullNameTooShort),
    ).toBeVisible();
    expect(screen.queryByText(copy.profileCard.errors.phoneInvalid)).toBeNull();
    expect(fullName).toHaveFocus();
    expect(
      container.querySelector("[data-profile-save-status]"),
    ).toBeEmptyDOMElement();

    fill(fullName, "  Nour Hassan  ");
    fill(phone, "  1001234567  ");
    fireEvent.click(save);

    expect(fullName).toHaveValue("Nour Hassan");
    expect(phone).toHaveValue("1001234567");
    expect(container.querySelector("[data-profile-probe]")).toHaveTextContent(
      "Nour Hassan|1001234567|tarek.elmasry@example.com|true|2",
    );
    const savedStatus = container.querySelector(
      "[data-profile-save-status]",
    ) as HTMLElement;
    expect(savedStatus).toHaveAttribute("role", "status");
    expect(savedStatus).toHaveAttribute("aria-live", "polite");
    expect(savedStatus).toHaveAttribute("aria-atomic", "true");
    expect(savedStatus).toHaveTextContent(copy.profileCard.saved);
    expect(
      screen.queryByText(copy.profileCard.errors.fullNameTooShort),
    ).toBeNull();
    expect(fullName).not.toHaveAttribute("aria-invalid");
    expect(phone).not.toHaveAttribute("aria-invalid");

    fill(fullName, "Nour Hassan Updated");
    expect(
      container.querySelector("[data-profile-save-status]"),
    ).toBeEmptyDOMElement();
  });

  it("validates the simulated password change inline and keeps rejected entries for correction", () => {
    const { container } = renderProfile();
    const current = inputData<HTMLInputElement>(
      "[data-profile-current-password]",
    );
    const next = inputData<HTMLInputElement>("[data-profile-new-password]");
    const confirm = inputData<HTMLInputElement>(
      "[data-profile-confirm-password]",
    );
    const submit = screen.getByRole("button", { name: passwordCopy.submit });

    fireEvent.click(submit);

    expect(screen.getByText(passwordCopy.errors.currentRequired)).toBeVisible();
    expect(screen.getByText(passwordCopy.errors.newRequired)).toBeVisible();
    expect(current).toHaveFocus();
    expect(current).toHaveAttribute("aria-invalid", "true");
    expect(next).toHaveAttribute("aria-invalid", "true");
    expect(
      container.querySelector("[data-profile-password-status]"),
    ).toBeEmptyDOMElement();

    fill(current, "current-demo-only");
    fill(next, "short");
    fill(confirm, "short");
    fireEvent.click(submit);

    expect(screen.getByText(passwordCopy.errors.newTooShort)).toBeVisible();
    expect(next).toHaveFocus();
    expect(next).toHaveValue("short");
    expect(screen.queryByText(passwordCopy.errors.currentRequired)).toBeNull();

    fill(next, "current-demo-only");
    fill(confirm, "current-demo-only");
    fireEvent.click(submit);

    expect(
      screen.getByText(passwordCopy.errors.newSameAsCurrent),
    ).toBeVisible();
    expect(next).toHaveFocus();

    fill(next, "new-demo-only");
    fill(confirm, "different-demo-only");
    fireEvent.click(submit);

    expect(screen.getByText(passwordCopy.errors.confirmMismatch)).toBeVisible();
    expect(confirm).toHaveFocus();
    expect(
      container.querySelector("[data-profile-password-status]"),
    ).toBeEmptyDOMElement();
    expect(current).toHaveValue("current-demo-only");
    expect(next).toHaveValue("new-demo-only");
    expect(confirm).toHaveValue("different-demo-only");
  });

  it("clears all three password inputs and announces the simulated outcome on valid submit", () => {
    const { container } = renderProfile();
    const current = inputData<HTMLInputElement>(
      "[data-profile-current-password]",
    );
    const next = inputData<HTMLInputElement>("[data-profile-new-password]");
    const confirm = inputData<HTMLInputElement>(
      "[data-profile-confirm-password]",
    );

    fill(current, "current-demo-only");
    fill(next, "new-demo-only");
    fill(confirm, "new-demo-only");
    fireEvent.click(screen.getByRole("button", { name: passwordCopy.submit }));

    expect(current).toHaveValue("");
    expect(next).toHaveValue("");
    expect(confirm).toHaveValue("");
    expect(current).not.toHaveAttribute("aria-invalid");
    expect(next).not.toHaveAttribute("aria-invalid");
    expect(confirm).not.toHaveAttribute("aria-invalid");
    const savedStatus = container.querySelector(
      "[data-profile-password-status]",
    ) as HTMLElement;
    expect(savedStatus).toHaveAttribute("role", "status");
    expect(savedStatus).toHaveAttribute("aria-live", "polite");
    expect(savedStatus).toHaveAttribute("aria-atomic", "true");
    expect(savedStatus).toHaveTextContent(passwordCopy.saved);
    expect(container.querySelector("[data-profile-probe]")).toHaveTextContent(
      "Tarek El-Masry|+20 100 123 4567",
    );

    fill(current, "another-current");
    expect(
      container.querySelector("[data-profile-password-status]"),
    ).toBeEmptyDOMElement();
  });

  it("keeps both status live regions mounted before any submission", () => {
    const { container } = renderProfile();

    for (const selector of [
      "[data-profile-save-status]",
      "[data-profile-password-status]",
    ]) {
      const region = container.querySelector(selector) as HTMLElement;
      expect(region).not.toBeNull();
      expect(region).toHaveAttribute("role", "status");
      expect(region).toHaveAttribute("aria-live", "polite");
      expect(region).toHaveAttribute("aria-atomic", "true");
      expect(region).toBeEmptyDOMElement();
    }
  });

  it("clears booking handoff and signs out to login from the security actions", () => {
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: copy.actions.signOut }));

    expect(mockClearBookingHandoff).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("accepts an initial profile and resets from the default fixture on a fresh mount", () => {
    const custom: PersonalProfile = {
      ...PERSONAL_PROFILE,
      fullName: "Nour Hassan",
      phone: "1001234567",
    };
    const first = renderProfile({ initialProfile: custom });
    expect(inputData<HTMLInputElement>("[data-profile-full-name]")).toHaveValue(
      "Nour Hassan",
    );
    first.unmount();

    renderProfile();
    expect(inputData<HTMLInputElement>("[data-profile-full-name]")).toHaveValue(
      "Tarek El-Masry",
    );
  });

  it("renders clean loading skeletons and error alerts", () => {
    const loadingView = renderProfile({ data: { status: "loading" } });
    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(copy.loading);
    expect(
      loadingView.container.querySelector("[aria-busy='true']"),
    ).not.toBeNull();
    expect(loadingView.container.querySelectorAll("form")).toHaveLength(0);
    expect(
      loadingView.container.querySelectorAll("[data-profile-card]"),
    ).toHaveLength(0);
    loadingView.unmount();

    const errorView = renderProfile({ data: { status: "error" } });
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.errorDescription);
    expect(errorView.container.querySelectorAll("form")).toHaveLength(0);
    expect(
      errorView.container.querySelectorAll("[data-profile-card]"),
    ).toHaveLength(0);
  });

  it("never writes to URLs or Web Storage while saving profile and password", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    renderProfile();

    fill(
      inputData<HTMLInputElement>("[data-profile-full-name]"),
      "Nour Hassan",
    );
    fill(inputData<HTMLInputElement>("[data-profile-phone]"), "1001234567");
    fireEvent.click(
      screen.getByRole("button", { name: copy.profileCard.save }),
    );

    fill(
      inputData<HTMLInputElement>("[data-profile-current-password]"),
      "current-demo-only",
    );
    fill(
      inputData<HTMLInputElement>("[data-profile-new-password]"),
      "new-demo-only",
    );
    fill(
      inputData<HTMLInputElement>("[data-profile-confirm-password]"),
      "new-demo-only",
    );
    fireEvent.click(screen.getByRole("button", { name: passwordCopy.submit }));

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
