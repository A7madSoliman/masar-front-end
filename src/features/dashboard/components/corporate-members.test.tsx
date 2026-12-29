// @vitest-environment jsdom

import { useState, type ReactNode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { MEMBERS } from "../model/fixtures";
import { CorporateMembers, type MembersData } from "./corporate-members";
import { CorporateWorkspaceProvider } from "./workspace-context";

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
}));

const labels = en.dashboard.members;
const copy = labels.inviteDialog;

const previousFocus = new WeakMap<HTMLDialogElement, HTMLElement | null>();
let lastExternalFocus: HTMLElement | null = null;

const handleFocusIn = (event: FocusEvent) => {
  const target = event.target;
  if (target instanceof HTMLElement && !target.closest("dialog")) {
    lastExternalFocus = target;
  }
};

beforeEach(() => {
  document.addEventListener("focusin", handleFocusIn);
  HTMLDialogElement.prototype.showModal = function () {
    if (this.open) return;
    previousFocus.set(this, lastExternalFocus);
    this.open = true;
    const firstField =
      this.querySelector<HTMLElement>("input, select") ??
      this.querySelector<HTMLElement>("button");
    firstField?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    const previous = previousFocus.get(this);
    previousFocus.delete(this);
    if (previous?.isConnected) previous.focus();
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  document.removeEventListener("focusin", handleFocusIn);
  lastExternalFocus = null;
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

function makeMembership(role: "admin" | "employee") {
  return [
    {
      memberId: "33333333-3333-4333-8333-333333333333",
      organizationId: "11111111-1111-4111-8111-111111111111",
      organizationName: "Nukhba Executive Group",
      role,
      status: "active" as const,
      joinedAt: "2026-11-01T09:00:00.000Z",
    },
  ];
}

function RoleHarness({
  initialRole,
  children,
}: {
  initialRole: "admin" | "employee";
  children: ReactNode;
}) {
  const [role, setRole] = useState<"admin" | "employee">(initialRole);
  return (
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <button type="button" onClick={() => setRole("employee")}>
        Switch to employee
      </button>
      <button type="button" onClick={() => setRole("admin")}>
        Switch to admin
      </button>
      {children}
    </CorporateWorkspaceProvider>
  );
}

function renderMembers({
  role = "admin",
  data,
  withRoleHarness = false,
}: {
  role?: "admin" | "employee";
  data?: MembersData;
  withRoleHarness?: boolean;
} = {}) {
  if (withRoleHarness) {
    return render(
      <RoleHarness initialRole={role}>
        <CorporateMembers labels={labels} locale="en" data={data} />
      </RoleHarness>,
    );
  }
  return render(
    <CorporateWorkspaceProvider initialMemberships={makeMembership(role)}>
      <CorporateMembers labels={labels} locale="en" data={data} />
    </CorporateWorkspaceProvider>,
  );
}

function memberRow(container: HTMLElement, id: string) {
  return container.querySelector(
    `[data-member-row="${id}"]`,
  ) as HTMLElement | null;
}

function memberCard(container: HTMLElement, id: string) {
  return container.querySelector(
    `[data-member-card="${id}"]`,
  ) as HTMLElement | null;
}

function kpiValue(container: HTMLElement, key: string) {
  return container.querySelector(`[data-member-kpi-value="${key}"]`)
    ?.textContent;
}

function openRowMenu(container: HTMLElement, id: string) {
  const row = memberRow(container, id);
  if (!row) throw new Error(`Missing member row ${id}`);
  const trigger = row.querySelector<HTMLButtonElement>(
    "[data-member-actions-trigger]",
  );
  if (!trigger) throw new Error(`Missing row menu trigger ${id}`);
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

function openInviteDialog() {
  const trigger = screen.getByRole("button", { name: labels.invite });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog", { name: copy.title });
  return { trigger, dialog };
}

describe("CorporateMembers", () => {
  it("renders the admin roster, live KPIs, semantic table and mobile cards", () => {
    const { container } = renderMembers();

    expect(
      screen.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();
    expect(screen.getByText(labels.description)).toBeVisible();
    expect(screen.getByRole("button", { name: labels.invite })).toBeVisible();
    expect(container.querySelectorAll("[data-member-kpi]")).toHaveLength(4);
    expect(kpiValue(container, "total")).toBe("6");
    expect(kpiValue(container, "active")).toBe("4");
    expect(kpiValue(container, "pending")).toBe("1");
    expect(kpiValue(container, "disabled")).toBe("1");

    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(6);
    expect(container.querySelectorAll("[data-member-card]")).toHaveLength(6);
    expect(
      screen.getByRole("button", {
        name: labels.table.openActions.replace("{name}", "Layla Mansour"),
      }),
    ).toHaveClass("size-11");

    const laylaRow = memberRow(container, "usr_nukhba_admin");
    expect(laylaRow).not.toBeNull();
    expect(within(laylaRow!).getByText("Layla Mansour")).toBeVisible();
    const laylaEmail = within(laylaRow!).getByText(
      "layla.mansour@nukhba.example",
    );
    expect(laylaEmail).toHaveAttribute("dir", "ltr");
    expect(within(laylaRow!).getByText(labels.roles.admin)).toBeVisible();
    expect(within(laylaRow!).getByText(labels.status.active)).toBeVisible();
    expect(within(laylaRow!).getByText("3")).toBeVisible();

    const salmaRow = memberRow(container, "usr_nukhba_pending_01");
    expect(within(salmaRow!).getByText(labels.status.pending)).toBeVisible();
    expect(within(salmaRow!).getByText("0")).toBeVisible();
    const ramiRow = memberRow(container, "usr_nukhba_disabled_01");
    expect(within(ramiRow!).getByText(labels.status.disabled)).toBeVisible();

    expect(
      screen.getByRole("searchbox", { name: labels.filters.search }),
    ).toHaveAttribute("type", "search");
    expect(container.querySelector("[data-member-status-filter]")).toHaveValue(
      "all",
    );
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "6",
    );

    expect(container).not.toHaveTextContent(
      /EEC|Example\.@gmail\.com|احمد حسن|عدد الرحالات|Password|Confirm Password|العنوان هنا|#C39754|#C36F29|#FF2C53/,
    );
  });

  it("inflects singular and plural result counts in English and French", () => {
    const enSingular = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateMembers
          labels={en.dashboard.members}
          locale="en"
          data={{ status: "ready", members: MEMBERS.slice(0, 1) }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      enSingular.container.querySelector("[data-member-count]"),
    ).toHaveAttribute("aria-label", "Showing 1 member");
    enSingular.unmount();

    const frSingular = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateMembers
          labels={fr.dashboard.members}
          locale="fr"
          data={{ status: "ready", members: MEMBERS.slice(0, 1) }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      frSingular.container.querySelector("[data-member-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 1 membre");
    frSingular.unmount();

    const enPlural = renderMembers();
    expect(
      enPlural.container.querySelector("[data-member-count]"),
    ).toHaveAttribute("aria-label", "Showing 6 members");
    enPlural.unmount();

    const frPlural = render(
      <CorporateWorkspaceProvider initialMemberships={makeMembership("admin")}>
        <CorporateMembers
          labels={fr.dashboard.members}
          locale="fr"
          data={{ status: "ready", members: MEMBERS }}
        />
      </CorporateWorkspaceProvider>,
    );
    expect(
      frPlural.container.querySelector("[data-member-count]"),
    ).toHaveAttribute("aria-label", "Affichage de 6 membres");
  });

  it("filters by status and in-memory search with reset and zero URL or storage writes", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { container } = renderMembers();
    const searchRegion = container.querySelector("search") as HTMLElement;
    expect(searchRegion).not.toBeNull();

    const status = container.querySelector<HTMLSelectElement>(
      "[data-member-status-filter]",
    )!;
    fireEvent.change(status, { target: { value: "pending" } });
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "1",
    );
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(1);
    expect(container.querySelectorAll("[data-member-card]")).toHaveLength(1);
    expect(container).toHaveTextContent("Salma El-Sayed");
    expect(kpiValue(container, "total")).toBe("6");
    expect(kpiValue(container, "pending")).toBe("1");

    fireEvent.click(
      within(searchRegion).getByRole("button", {
        name: labels.filters.reset,
      }),
    );
    expect(status).toHaveValue("all");
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "6",
    );

    fireEvent.change(status, { target: { value: "disabled" } });
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(1);
    expect(container).toHaveTextContent("Rami Nabil");
    fireEvent.change(status, { target: { value: "active" } });
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(4);
    fireEvent.click(
      within(searchRegion).getByRole("button", {
        name: labels.filters.reset,
      }),
    );

    const search = screen.getByRole("searchbox", {
      name: labels.filters.search,
    });
    fireEvent.change(search, { target: { value: "  LAYLA " } });
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "1",
    );
    expect(container).toHaveTextContent("Layla Mansour");

    fireEvent.change(search, { target: { value: "nukhba.example" } });
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "6",
    );

    fireEvent.change(search, { target: { value: "no-such-member" } });
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "0",
    );
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(0);
    expect(screen.getByText(labels.noMatchesTitle)).toBeVisible();
    expect(screen.getByText(labels.noMatchesDescription)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: labels.filters.reset }));
    expect(search).toHaveValue("");
    expect(status).toHaveValue("all");
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(6);

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("opens the native invite dialog, validates email and duplicates, and invites with and without an optional name", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { container } = renderMembers();
    const { dialog } = openInviteDialog();

    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveTextContent(copy.description);
    expect(
      within(dialog).getByRole("heading", { level: 2, name: copy.title }),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: copy.close }),
    ).toHaveClass("size-11");
    expect(within(dialog).getByText(copy.fullNameHint)).toBeVisible();
    expect(within(dialog).getByText(copy.emailHint)).toBeVisible();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(copy.fullName),
    ) as HTMLInputElement;
    const emailInput = within(dialog).getByLabelText(
      /work email/i,
    ) as HTMLInputElement;
    const roleSelect = within(dialog).getByLabelText(
      copy.role,
    ) as HTMLSelectElement;
    expect(dialog.querySelectorAll("[name]")).toHaveLength(0);
    expect(roleSelect).toHaveClass("ps-4", "pe-10");
    expect(
      within(roleSelect).getByRole("option", { name: labels.roles.employee }),
    ).toBeInTheDocument();
    expect(
      within(roleSelect).getByRole("option", { name: labels.roles.admin }),
    ).toBeInTheDocument();
    expect(nameInput).toHaveFocus();
    expect(emailInput).toHaveAttribute("dir", "ltr");

    const submit = within(dialog).getByRole("button", {
      name: copy.submit,
    });

    fireEvent.click(submit);
    expect(emailInput).toHaveFocus();
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    let alert = within(dialog).getByRole("alert");
    expect(alert).toHaveTextContent(copy.errors.invalidEmail);
    expect(emailInput.getAttribute("aria-describedby")).toContain(alert.id);

    const duplicateCases = [
      ["  LAYLA.MANSOUR@NUKHBA.EXAMPLE ", copy.errors.duplicateActive],
      [" salma.elsayed@nukhba.example ", copy.errors.duplicatePending],
      [" RAMI.NABIL@NUKHBA.EXAMPLE ", copy.errors.duplicateDisabled],
      ["not-an-email", copy.errors.invalidEmail],
    ] as const;

    for (const [email, message] of duplicateCases) {
      fireEvent.change(emailInput, { target: { value: email } });
      expect(emailInput).not.toHaveAttribute("aria-invalid");
      fireEvent.click(submit);
      alert = within(dialog).getByRole("alert");
      expect(alert).toHaveTextContent(message);
      expect(emailInput).toHaveFocus();
      expect(emailInput).toHaveAttribute("aria-invalid", "true");
    }

    fireEvent.change(emailInput, {
      target: { value: "  New.Member@Nukhba.Example  " },
    });
    fireEvent.change(roleSelect, { target: { value: "admin" } });
    fireEvent.click(submit);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(kpiValue(container, "total")).toBe("7");
    expect(kpiValue(container, "active")).toBe("4");
    expect(kpiValue(container, "pending")).toBe("2");
    expect(kpiValue(container, "disabled")).toBe("1");
    expect(container.querySelector("[data-member-count]")).toHaveTextContent(
      "7",
    );

    const firstRow = memberRow(container, "usr_nukhba_invite_01")!;
    expect(firstRow).not.toBeNull();
    expect(
      within(firstRow).getByText("new.member@nukhba.example"),
    ).toHaveAttribute("dir", "ltr");
    expect(within(firstRow).getByText(labels.roles.admin)).toBeVisible();
    expect(within(firstRow).getByText(labels.status.pending)).toBeVisible();
    expect(container.querySelectorAll("[data-member-row]")[0]).toBe(firstRow);
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.invited.replace(
        "{name}",
        "new.member@nukhba.example",
      ),
    );

    const secondOpen = openInviteDialog();
    const secondDialog = secondOpen.dialog;
    fireEvent.change(
      within(secondDialog).getByLabelText(new RegExp(copy.fullName)),
      { target: { value: "  Nour Adel  " } },
    );
    fireEvent.change(within(secondDialog).getByLabelText(/work email/i), {
      target: { value: "Nour.Adel@Nukhba.Example" },
    });
    fireEvent.click(
      within(secondDialog).getByRole("button", { name: copy.submit }),
    );

    expect(kpiValue(container, "total")).toBe("8");
    expect(kpiValue(container, "pending")).toBe("3");
    const secondRow = memberRow(container, "usr_nukhba_invite_02")!;
    expect(within(secondRow).getByText("Nour Adel")).toBeVisible();
    expect(
      within(secondRow).getByText("nour.adel@nukhba.example"),
    ).toHaveAttribute("dir", "ltr");
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.invited.replace("{name}", "Nour Adel"),
    );

    const cancelOpen = openInviteDialog();
    fireEvent.click(
      within(cancelOpen.dialog).getByRole("button", { name: copy.cancel }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cancelOpen.trigger).toHaveFocus();

    const backdropOpen = openInviteDialog();
    fireEvent.click(backdropOpen.dialog);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(backdropOpen.trigger).toHaveFocus();

    expect(setItem).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("supports keyboard row menus, resend/cancel, disable/reactivate and the Last Active Admin guardrail", async () => {
    const { container } = renderMembers();
    const pendingId = "usr_nukhba_pending_01";

    const trigger = openRowMenu(container, pendingId);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = document.querySelector(
      `[data-member-menu="${pendingId}"]`,
    ) as HTMLElement;
    expect(menu).toBeVisible();
    expect(menu).toHaveAttribute("role", "menu");

    const resendItem = within(menu).getByRole("menuitem", {
      name: labels.actions.resend,
    });
    const cancelItem = within(menu).getByRole("menuitem", {
      name: labels.actions.cancel,
    });
    expect(resendItem).toHaveFocus();
    fireEvent.keyDown(resendItem, { key: "ArrowDown" });
    expect(cancelItem).toHaveFocus();
    fireEvent.keyDown(cancelItem, { key: "ArrowDown" });
    expect(resendItem).toHaveFocus();
    fireEvent.keyDown(resendItem, { key: "End" });
    expect(cancelItem).toHaveFocus();
    fireEvent.keyDown(cancelItem, { key: "Home" });
    expect(resendItem).toHaveFocus();
    fireEvent.keyDown(resendItem, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    openRowMenu(container, pendingId);
    await act(async () => {
      await new Promise<void>((resolve) => {
        if (typeof window.requestAnimationFrame === "function") {
          window.requestAnimationFrame(() => resolve());
        } else {
          setTimeout(resolve, 0);
        }
      });
    });
    fireEvent.scroll(window);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    openRowMenu(container, pendingId);
    fireEvent(window, new Event("resize"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    openRowMenu(container, pendingId);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    openRowMenu(container, pendingId);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${pendingId}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.resend }),
    );
    expect(memberRow(container, pendingId)).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.resent.replace("{name}", "Salma El-Sayed"),
    );

    openRowMenu(container, pendingId);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${pendingId}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.cancel }),
    );
    expect(memberRow(container, pendingId)).toBeNull();
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(5);
    expect(kpiValue(container, "total")).toBe("5");
    expect(kpiValue(container, "pending")).toBe("0");
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.cancelled.replace("{name}", "Salma El-Sayed"),
    );

    const hanaId = "usr_nukhba_ops";
    openRowMenu(container, hanaId);
    fireEvent.click(
      within(
        document.querySelector(`[data-member-menu="${hanaId}"]`) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.makeEmployee }),
    );
    expect(
      within(memberRow(container, hanaId)!).getByText(labels.roles.employee),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.madeEmployee.replace("{name}", "Hana Youssef"),
    );

    const laylaId = "usr_nukhba_admin";
    openRowMenu(container, laylaId);
    const laylaMenu = document.querySelector(
      `[data-member-menu="${laylaId}"]`,
    ) as HTMLElement;
    const lockedDemote = within(laylaMenu).getByRole("menuitem", {
      name: labels.actions.makeEmployee,
    });
    const lockedDisable = within(laylaMenu).getByRole("menuitem", {
      name: labels.actions.disable,
    });
    expect(lockedDemote).toHaveAttribute("aria-disabled", "true");
    expect(lockedDisable).toHaveAttribute("aria-disabled", "true");
    expect(
      within(laylaMenu).getByText(labels.actions.lastAdminNote),
    ).toBeVisible();
    fireEvent.click(lockedDemote);
    fireEvent.click(lockedDisable);
    expect(
      within(memberRow(container, laylaId)!).getByText(labels.roles.admin),
    ).toBeVisible();
    expect(memberRow(container, laylaId)).toHaveTextContent(
      labels.status.active,
    );

    fireEvent.keyDown(lockedDemote, { key: "Escape" });
    const laylaCard = memberCard(container, laylaId)!;
    const cardDemote = within(laylaCard).getByRole("button", {
      name: labels.actions.makeEmployee,
    });
    const cardDisable = within(laylaCard).getByRole("button", {
      name: labels.actions.disable,
    });
    expect(cardDemote).toBeDisabled();
    expect(cardDemote).toHaveAttribute("aria-disabled", "true");
    expect(cardDisable).toBeDisabled();
    expect(cardDisable).toHaveAttribute("aria-disabled", "true");
    expect(
      within(laylaCard).getByText(labels.actions.lastAdminNote),
    ).toBeVisible();

    const omarCard = memberCard(container, "usr_nukhba_employee")!;
    fireEvent.click(
      within(omarCard).getByRole("button", { name: labels.actions.makeAdmin }),
    );
    expect(
      within(memberRow(container, "usr_nukhba_employee")!).getByText(
        labels.roles.admin,
      ),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.madeAdmin.replace("{name}", "Omar Farouk"),
    );
    expect(
      within(memberCard(container, laylaId)!).getByRole("button", {
        name: labels.actions.makeEmployee,
      }),
    ).not.toBeDisabled();

    const karimId = "usr_nukhba_sales";
    openRowMenu(container, karimId);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${karimId}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.disable }),
    );
    expect(kpiValue(container, "active")).toBe("3");
    expect(kpiValue(container, "disabled")).toBe("2");
    expect(
      within(memberRow(container, karimId)!).getByText(labels.status.disabled),
    ).toBeVisible();
    expect(
      within(memberRow(container, karimId)!).getByText(labels.roles.employee),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.disabled.replace("{name}", "Karim Haddad"),
    );

    openRowMenu(container, karimId);
    fireEvent.click(
      within(
        document.querySelector(
          `[data-member-menu="${karimId}"]`,
        ) as HTMLElement,
      ).getByRole("menuitem", { name: labels.actions.reactivate }),
    );
    expect(kpiValue(container, "active")).toBe("4");
    expect(kpiValue(container, "disabled")).toBe("1");
    expect(
      within(memberRow(container, karimId)!).getByText(labels.status.active),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      labels.announcements.reactivated.replace("{name}", "Karim Haddad"),
    );
  });

  it("moves focus to the adjacent row trigger after cancelling a pending invitation", () => {
    const { container } = renderMembers();
    const pendingId = "usr_nukhba_pending_01";
    openRowMenu(container, pendingId);
    const menu = document.querySelector(
      `[data-member-menu="${pendingId}"]`,
    ) as HTMLElement;
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: labels.actions.cancel }),
    );

    expect(memberRow(container, pendingId)).toBeNull();
    const nextTrigger = container.querySelector(
      '[data-member-actions-trigger="usr_nukhba_disabled_01"]',
    ) as HTMLElement;
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(nextTrigger);
  });

  it("falls back to the invite action when cancelling empties the filtered roster", () => {
    const { container } = renderMembers();
    const status = container.querySelector<HTMLSelectElement>(
      "[data-member-status-filter]",
    )!;
    fireEvent.change(status, { target: { value: "pending" } });
    const pendingId = "usr_nukhba_pending_01";
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(1);
    openRowMenu(container, pendingId);
    const menu = document.querySelector(
      `[data-member-menu="${pendingId}"]`,
    ) as HTMLElement;
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: labels.actions.cancel }),
    );

    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(0);
    const inviteTrigger = container.querySelector(
      "[data-invite-member-trigger]",
    ) as HTMLElement;
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(inviteTrigger);
  });

  it("shows the synchronous restricted state without roster data or open overlays after switching to employee", () => {
    const { container } = renderMembers({ withRoleHarness: true });
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(6);

    const { dialog } = openInviteDialog();
    expect(dialog).toHaveAttribute("open");

    fireEvent.click(screen.getByRole("button", { name: "Switch to employee" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const restricted = container.querySelector(
      "[data-admin-restricted='members']",
    ) as HTMLElement | null;
    expect(restricted).not.toBeNull();
    expect(restricted).toHaveAttribute("data-members-restricted", "true");
    expect(restricted).not.toHaveAttribute("data-expenses-restricted");
    expect(
      screen.getByRole("heading", { level: 1, name: labels.restricted.title }),
    ).toBeVisible();
    expect(screen.getByText(labels.restricted.description)).toBeVisible();
    expect(screen.getByText(labels.restricted.note)).toBeVisible();
    expect(
      screen.getByRole("link", { name: labels.restricted.backToOverview }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      screen.getByRole("link", { name: labels.restricted.viewTrips }),
    ).toHaveAttribute("href", "/dashboard/trips");

    expect(container.querySelector("[data-member-row]")).toBeNull();
    expect(container.querySelector("[data-member-card]")).toBeNull();
    expect(container.querySelector("[data-member-kpi]")).toBeNull();
    expect(container.querySelector("[data-member-count]")).toBeNull();
    expect(container.querySelector("[data-invite-member-trigger]")).toBeNull();
    expect(container.querySelector("[data-member-status-filter]")).toBeNull();
    expect(container).not.toHaveTextContent("layla.mansour@nukhba.example");
    expect(container).not.toHaveTextContent("salma.elsayed@nukhba.example");
    expect(container).not.toHaveTextContent("usr_nukhba");
    expect(document.querySelector("[data-member-menu]")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Switch to admin" }));
    expect(container.querySelectorAll("[data-member-row]")).toHaveLength(6);
    expect(kpiValue(container, "total")).toBe("6");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    openRowMenu(container, "usr_nukhba_pending_01");
    expect(screen.getByRole("menu")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Switch to employee" }));
    expect(document.querySelector("[data-member-menu]")).toBeNull();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(container.querySelector("[data-members-restricted]")).not.toBeNull();
  });

  it("renders an immediate zero-data restricted state for employees and records no storage writes", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { container } = renderMembers({ role: "employee" });

    expect(
      container.querySelector("[data-admin-restricted='members']"),
    ).not.toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: labels.restricted.title }),
    ).toBeVisible();
    expect(container.querySelector("[data-member-row]")).toBeNull();
    expect(container.querySelector("[data-invite-member-trigger]")).toBeNull();
    expect(container).not.toHaveTextContent("layla.mansour@nukhba.example");
    expect(container).not.toHaveTextContent("Omar Farouk");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("renders loading skeletons, error alerts and the empty state", () => {
    const loadingView = renderMembers({ data: { status: "loading" } });
    expect(
      screen.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(labels.loading);
    expect(
      loadingView.container.querySelector("[aria-busy='true']"),
    ).not.toBeNull();
    expect(loadingView.container.querySelector("[data-member-row]")).toBeNull();
    loadingView.unmount();

    const errorView = renderMembers({ data: { status: "error" } });
    expect(screen.getByRole("alert")).toHaveTextContent(labels.errorTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(
      labels.errorDescription,
    );
    expect(errorView.container.querySelector("[data-member-row]")).toBeNull();
    errorView.unmount();

    const emptyView = renderMembers({
      data: { status: "ready", members: [] },
    });
    expect(screen.getByText(labels.emptyTitle)).toBeVisible();
    expect(screen.getByText(labels.emptyDescription)).toBeVisible();
    expect(kpiValue(emptyView.container, "total")).toBe("0");
    expect(
      emptyView.container.querySelector("[data-member-count]"),
    ).toHaveTextContent("0");
    expect(emptyView.container.querySelector("[data-member-row]")).toBeNull();
    expect(
      emptyView.container.querySelector("[data-member-status-filter]"),
    ).toBeNull();
  });
});
