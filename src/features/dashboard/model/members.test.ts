import { describe, expect, it } from "vitest";
import { MEMBERS, ORGANIZATION, TRIPS } from "./fixtures";
import {
  DEFAULT_MEMBER_FILTERS,
  cancelInvitation,
  changeMemberRole,
  disableMember,
  filterMembers,
  getMemberSummary,
  getMemberTripCount,
  hasActiveMemberFilters,
  inviteMember,
  isLastActiveAdmin,
  reactivateMember,
  resendInvitation,
} from "./members";
import type { CorporateMember, CorporateRole } from "./types";

function fixtureMember(id: string): CorporateMember {
  const member = MEMBERS.find((item) => item.id === id);
  if (!member) {
    throw new Error(`Missing fixture member ${id}`);
  }
  return member;
}

describe("corporate member roster model", () => {
  it("populates the six fictional Nukhba members with normalized emails and statuses", () => {
    expect(MEMBERS).toHaveLength(6);
    expect(
      MEMBERS.map((member) => ({
        id: member.id,
        name: member.name,
        email: member.email,
        role: member.role,
        status: member.status,
      })),
    ).toEqual([
      {
        id: "usr_nukhba_admin",
        name: "Layla Mansour",
        email: "layla.mansour@nukhba.example",
        role: "admin",
        status: "active",
      },
      {
        id: "usr_nukhba_ops",
        name: "Hana Youssef",
        email: "hana.youssef@nukhba.example",
        role: "admin",
        status: "active",
      },
      {
        id: "usr_nukhba_employee",
        name: "Omar Farouk",
        email: "omar.farouk@nukhba.example",
        role: "employee",
        status: "active",
      },
      {
        id: "usr_nukhba_sales",
        name: "Karim Haddad",
        email: "karim.haddad@nukhba.example",
        role: "employee",
        status: "active",
      },
      {
        id: "usr_nukhba_pending_01",
        name: "Salma El-Sayed",
        email: "salma.elsayed@nukhba.example",
        role: "employee",
        status: "pending",
      },
      {
        id: "usr_nukhba_disabled_01",
        name: "Rami Nabil",
        email: "rami.nabil@nukhba.example",
        role: "employee",
        status: "disabled",
      },
    ]);

    for (const member of MEMBERS) {
      expect(member.organizationId).toBe(ORGANIZATION.id);
      expect(member.email).toBe(member.email.trim().toLowerCase());
      expect(member.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      expect(new Set(MEMBERS.map((item) => item.email)).size).toBe(
        MEMBERS.length,
      );
    }
    expect(fixtureMember("usr_nukhba_pending_01").invitedAt).toBeTruthy();
  });

  it("reconciles per-member trip counts 1:1 with all eleven organization trips", () => {
    const counts = Object.fromEntries(
      MEMBERS.map((member) => [
        member.id,
        getMemberTripCount(member.id, TRIPS),
      ]),
    );

    expect(counts).toEqual({
      usr_nukhba_admin: 3,
      usr_nukhba_ops: 2,
      usr_nukhba_employee: 4,
      usr_nukhba_sales: 2,
      usr_nukhba_pending_01: 0,
      usr_nukhba_disabled_01: 0,
    });
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
      TRIPS.length,
    );
    expect(getMemberTripCount("usr_nonexistent", TRIPS)).toBe(0);
  });

  it("derives live summary counts from the current roster", () => {
    expect(getMemberSummary(MEMBERS)).toEqual({
      total: 6,
      active: 4,
      pending: 1,
      disabled: 1,
      activeAdmins: 2,
    });

    const invited = inviteMember(MEMBERS, {
      email: "new.member@nukhba.example",
      role: "admin",
    });
    expect(invited.ok).toBe(true);
    if (!invited.ok) return;
    expect(getMemberSummary(invited.members)).toEqual({
      total: 7,
      active: 4,
      pending: 2,
      disabled: 1,
      activeAdmins: 2,
    });

    const disabled = disableMember(invited.members, "usr_nukhba_employee");
    expect(disabled.ok).toBe(true);
    if (!disabled.ok) return;
    expect(getMemberSummary(disabled.members)).toEqual({
      total: 7,
      active: 3,
      pending: 2,
      disabled: 2,
      activeAdmins: 2,
    });
  });
});

describe("in-memory member filtering", () => {
  it("filters by account status and case-insensitive name or email search", () => {
    expect(filterMembers(DEFAULT_MEMBER_FILTERS, MEMBERS)).toHaveLength(6);
    expect(
      filterMembers({ status: "all", query: "   " }, MEMBERS),
    ).toHaveLength(6);
    expect(
      filterMembers({ status: "active", query: "" }, MEMBERS).map(
        (member) => member.id,
      ),
    ).toEqual([
      "usr_nukhba_admin",
      "usr_nukhba_ops",
      "usr_nukhba_employee",
      "usr_nukhba_sales",
    ]);
    expect(
      filterMembers({ status: "pending", query: "" }, MEMBERS).map(
        (member) => member.name,
      ),
    ).toEqual(["Salma El-Sayed"]);
    expect(
      filterMembers({ status: "disabled", query: "" }, MEMBERS).map(
        (member) => member.name,
      ),
    ).toEqual(["Rami Nabil"]);

    expect(
      filterMembers({ status: "all", query: "  LAYLA " }, MEMBERS).map(
        (member) => member.id,
      ),
    ).toEqual(["usr_nukhba_admin"]);
    expect(
      filterMembers({ status: "all", query: "HANA.YOUSSEF@" }, MEMBERS).map(
        (member) => member.id,
      ),
    ).toEqual(["usr_nukhba_ops"]);
    expect(
      filterMembers({ status: "all", query: "nukhba.example" }, MEMBERS),
    ).toHaveLength(6);
    expect(
      filterMembers({ status: "pending", query: "salma" }, MEMBERS),
    ).toHaveLength(1);
    expect(
      filterMembers({ status: "pending", query: "karim" }, MEMBERS),
    ).toEqual([]);
  });

  it("detects active filters without treating whitespace as a search", () => {
    expect(hasActiveMemberFilters(DEFAULT_MEMBER_FILTERS)).toBe(false);
    expect(
      hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, query: "   " }),
    ).toBe(false);
    expect(
      hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, query: "salma" }),
    ).toBe(true);
    expect(
      hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, status: "pending" }),
    ).toBe(true);
  });
});

describe("member invitation lifecycle", () => {
  it("normalizes email, trims optional name and prepends a pending member with deterministic ID", () => {
    const before = [...MEMBERS];
    const result = inviteMember(MEMBERS, {
      fullName: "  Nour Adel  ",
      email: "  Nour.Adel@Nukhba.Example  ",
      role: "employee",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.members).toHaveLength(7);
    expect(result.members[0]).toMatchObject({
      id: "usr_nukhba_invite_01",
      organizationId: ORGANIZATION.id,
      name: "Nour Adel",
      email: "nour.adel@nukhba.example",
      role: "employee",
      status: "pending",
    });
    expect(result.members[0]!.invitedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
    );
    expect(result.members.slice(1)).toEqual(MEMBERS);
    expect(MEMBERS).toEqual(before);
  });

  it("uses the normalized email as the display name when the optional full name is omitted", () => {
    const result = inviteMember(MEMBERS, {
      fullName: "   ",
      email: "Advisor@Nukhba.Example",
      role: "admin",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.members[0]).toMatchObject({
      name: "advisor@nukhba.example",
      email: "advisor@nukhba.example",
      role: "admin",
      status: "pending",
    });

    const omitted = inviteMember(result.members, {
      email: "second@nukhba.example",
      role: "employee",
    });
    expect(omitted.ok).toBe(true);
    if (!omitted.ok) return;
    expect(omitted.members[0]!.id).toBe("usr_nukhba_invite_02");
    expect(omitted.members[0]!.name).toBe("second@nukhba.example");
    expect(omitted.members[1]!.id).toBe("usr_nukhba_invite_01");
  });

  it("validates optional full name bounds (3-80) when provided", () => {
    expect(
      inviteMember(MEMBERS, {
        fullName: "Ab",
        email: "short.name@nukhba.example",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "fullNameTooShort" });

    expect(
      inviteMember(MEMBERS, {
        fullName: "A".repeat(81),
        email: "long.name@nukhba.example",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "fullNameTooLong" });
  });

  it("rejects invalid email syntax before creating a member", () => {
    for (const email of [
      "",
      "   ",
      "not-an-email",
      "missing@domain",
      "two@@nukhba.example",
      "with space@nukhba.example",
    ]) {
      expect(inviteMember(MEMBERS, { email, role: "employee" })).toEqual({
        ok: false,
        error: "invalidEmail",
      });
    }
  });

  it("rejects duplicates case-insensitively across active, pending and disabled statuses", () => {
    expect(
      inviteMember(MEMBERS, {
        email: "  LAYLA.MANSOUR@NUKHBA.EXAMPLE ",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "duplicateActive" });
    expect(
      inviteMember(MEMBERS, {
        email: "Salma.Elsayed@Nukhba.Example",
        role: "employee",
      }),
    ).toEqual({ ok: false, error: "duplicatePending" });
    expect(
      inviteMember(MEMBERS, {
        email: "RAMI.NABIL@nukhba.example",
        role: "admin",
      }),
    ).toEqual({ ok: false, error: "duplicateDisabled" });

    const created = inviteMember(MEMBERS, {
      email: "new.member@nukhba.example",
      role: "employee",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(
      inviteMember(created.members, {
        email: "NEW.MEMBER@NUKHBA.EXAMPLE",
        role: "admin",
      }),
    ).toEqual({ ok: false, error: "duplicatePending" });
  });

  it("resends only pending invitations and advances invitedAt", () => {
    const before = fixtureMember("usr_nukhba_pending_01");
    const result = resendInvitation(MEMBERS, before.id);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const updated = result.members.find((member) => member.id === before.id);
    expect(updated?.status).toBe("pending");
    expect(updated?.invitedAt).not.toBe(before.invitedAt);
    expect(Date.parse(updated!.invitedAt!)).toBeGreaterThan(
      Date.parse(before.invitedAt!),
    );
    expect(result.members.find((member) => member.id === before.id)).not.toBe(
      before,
    );
    expect(MEMBERS.find((member) => member.id === before.id)?.invitedAt).toBe(
      before.invitedAt,
    );

    expect(resendInvitation(MEMBERS, "usr_nukhba_admin")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(resendInvitation(MEMBERS, "usr_nukhba_disabled_01")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(resendInvitation(MEMBERS, "missing")).toEqual({
      ok: false,
      error: "memberNotFound",
    });
  });

  it("cancels only pending invitations and leaves the original roster immutable", () => {
    const before = [...MEMBERS];
    const result = cancelInvitation(MEMBERS, "usr_nukhba_pending_01");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.members).toHaveLength(5);
    expect(
      result.members.some((member) => member.id === "usr_nukhba_pending_01"),
    ).toBe(false);
    expect(result.members).not.toContain(
      fixtureMember("usr_nukhba_pending_01"),
    );
    expect(MEMBERS).toEqual(before);

    expect(cancelInvitation(MEMBERS, "usr_nukhba_admin")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(cancelInvitation(MEMBERS, "missing")).toEqual({
      ok: false,
      error: "memberNotFound",
    });
  });
});

describe("member status and Last Active Admin guardrail", () => {
  it("demotes an admin while another active admin remains", () => {
    const result = changeMemberRole(MEMBERS, "usr_nukhba_ops", "employee");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.members.find((member) => member.id === "usr_nukhba_ops"),
    ).toMatchObject({ role: "employee", status: "active" });
    expect(getMemberSummary(result.members).activeAdmins).toBe(1);
    expect(MEMBERS.find((member) => member.id === "usr_nukhba_ops")?.role).toBe(
      "admin",
    );
  });

  it("promotes an active employee to corporate admin", () => {
    const result = changeMemberRole(MEMBERS, "usr_nukhba_employee", "admin");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.members.find((member) => member.id === "usr_nukhba_employee"),
    ).toMatchObject({ role: "admin", status: "active" });
    expect(getMemberSummary(result.members).activeAdmins).toBe(3);
  });

  it("rejects role changes for non-active or unknown members", () => {
    expect(changeMemberRole(MEMBERS, "usr_nukhba_pending_01", "admin")).toEqual(
      { ok: false, error: "invalidTransition" },
    );
    expect(
      changeMemberRole(MEMBERS, "usr_nukhba_disabled_01", "admin"),
    ).toEqual({ ok: false, error: "invalidTransition" });
    expect(changeMemberRole(MEMBERS, "missing", "admin")).toEqual({
      ok: false,
      error: "memberNotFound",
    });
    expect(
      changeMemberRole(
        MEMBERS,
        "usr_nukhba_employee",
        "owner" as CorporateRole,
      ),
    ).toEqual({ ok: false, error: "invalidRole" });
  });

  it("blocks demoting and disabling the final active admin until another admin exists", () => {
    const demoted = changeMemberRole(MEMBERS, "usr_nukhba_ops", "employee");
    expect(demoted.ok).toBe(true);
    if (!demoted.ok) return;

    const layla = demoted.members.find(
      (member) => member.id === "usr_nukhba_admin",
    )!;
    expect(isLastActiveAdmin(layla, demoted.members)).toBe(true);
    expect(
      isLastActiveAdmin(
        demoted.members.find((member) => member.id === "usr_nukhba_ops")!,
        demoted.members,
      ),
    ).toBe(false);

    expect(changeMemberRole(demoted.members, layla.id, "employee")).toEqual({
      ok: false,
      error: "lastActiveAdmin",
    });
    expect(disableMember(demoted.members, layla.id)).toEqual({
      ok: false,
      error: "lastActiveAdmin",
    });

    const promoted = changeMemberRole(
      demoted.members,
      "usr_nukhba_employee",
      "admin",
    );
    expect(promoted.ok).toBe(true);
    if (!promoted.ok) return;
    expect(
      isLastActiveAdmin(
        promoted.members.find((member) => member.id === layla.id)!,
        promoted.members,
      ),
    ).toBe(false);
    expect(changeMemberRole(promoted.members, layla.id, "employee").ok).toBe(
      true,
    );
  });

  it("blocks disabling the final active admin even when another admin is only pending", () => {
    const invited = inviteMember(MEMBERS, {
      fullName: "Pending Admin",
      email: "pending.admin@nukhba.example",
      role: "admin",
    });
    expect(invited.ok).toBe(true);
    if (!invited.ok) return;

    const demoted = changeMemberRole(
      invited.members,
      "usr_nukhba_ops",
      "employee",
    );
    expect(demoted.ok).toBe(true);
    if (!demoted.ok) return;

    expect(disableMember(demoted.members, "usr_nukhba_admin")).toEqual({
      ok: false,
      error: "lastActiveAdmin",
    });
    expect(getMemberSummary(demoted.members).activeAdmins).toBe(1);
  });

  it("disables a non-final admin or an active employee while preserving role and trip count", () => {
    const disabledAdmin = disableMember(MEMBERS, "usr_nukhba_ops");
    expect(disabledAdmin.ok).toBe(true);
    if (!disabledAdmin.ok) return;
    expect(
      disabledAdmin.members.find((member) => member.id === "usr_nukhba_ops"),
    ).toMatchObject({ role: "admin", status: "disabled" });
    expect(getMemberSummary(disabledAdmin.members).activeAdmins).toBe(1);

    const disabledEmployee = disableMember(MEMBERS, "usr_nukhba_employee");
    expect(disabledEmployee.ok).toBe(true);
    if (!disabledEmployee.ok) return;
    const omar = disabledEmployee.members.find(
      (member) => member.id === "usr_nukhba_employee",
    )!;
    expect(omar).toMatchObject({ role: "employee", status: "disabled" });
    expect(getMemberTripCount(omar.id, TRIPS)).toBe(4);
    expect(getMemberSummary(disabledEmployee.members)).toMatchObject({
      active: 3,
      disabled: 2,
    });
  });

  it("rejects disabling non-active or unknown members", () => {
    expect(disableMember(MEMBERS, "usr_nukhba_pending_01")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(disableMember(MEMBERS, "usr_nukhba_disabled_01")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(disableMember(MEMBERS, "missing")).toEqual({
      ok: false,
      error: "memberNotFound",
    });
  });

  it("reactivates only disabled members while preserving role and trip count", () => {
    const reactivated = reactivateMember(MEMBERS, "usr_nukhba_disabled_01");
    expect(reactivated.ok).toBe(true);
    if (!reactivated.ok) return;
    const rami = reactivated.members.find(
      (member) => member.id === "usr_nukhba_disabled_01",
    )!;
    expect(rami).toMatchObject({ role: "employee", status: "active" });
    expect(getMemberTripCount(rami.id, TRIPS)).toBe(0);
    expect(getMemberSummary(reactivated.members)).toEqual({
      total: 6,
      active: 5,
      pending: 1,
      disabled: 0,
      activeAdmins: 2,
    });

    const disabledAdmin = disableMember(MEMBERS, "usr_nukhba_ops");
    expect(disabledAdmin.ok).toBe(true);
    if (!disabledAdmin.ok) return;
    const restoredAdmin = reactivateMember(
      disabledAdmin.members,
      "usr_nukhba_ops",
    );
    expect(restoredAdmin.ok).toBe(true);
    if (!restoredAdmin.ok) return;
    expect(
      restoredAdmin.members.find((member) => member.id === "usr_nukhba_ops"),
    ).toMatchObject({ role: "admin", status: "active" });
    expect(getMemberSummary(restoredAdmin.members).activeAdmins).toBe(2);

    expect(reactivateMember(MEMBERS, "usr_nukhba_admin")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(reactivateMember(MEMBERS, "usr_nukhba_pending_01")).toEqual({
      ok: false,
      error: "invalidTransition",
    });
    expect(reactivateMember(MEMBERS, "missing")).toEqual({
      ok: false,
      error: "memberNotFound",
    });
  });
});
