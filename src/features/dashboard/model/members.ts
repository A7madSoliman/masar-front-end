import { validateFullName } from "@/lib/validation/fields";
import { MEMBERS, ORGANIZATION, TRIPS } from "./fixtures";
import type {
  CorporateMember,
  CorporateRole,
  CorporateTrip,
  MemberStatus,
} from "./types";

export const MEMBER_STATUS_FILTERS = [
  "all",
  "active",
  "pending",
  "disabled",
] as const;

export type MemberStatusFilter = (typeof MEMBER_STATUS_FILTERS)[number];

export interface MemberFilters {
  status: MemberStatusFilter;
  query: string;
}

export const DEFAULT_MEMBER_FILTERS: MemberFilters = {
  status: "all",
  query: "",
};

export function hasActiveMemberFilters(filters: MemberFilters): boolean {
  return (
    filters.status !== DEFAULT_MEMBER_FILTERS.status ||
    filters.query.trim() !== ""
  );
}

export interface MemberSummary {
  total: number;
  active: number;
  pending: number;
  disabled: number;
  activeAdmins: number;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidMemberEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeMemberEmail(email));
}

/**
 * Counts every trip in the organization requested by the member across all
 * booking months. It never mutates trips or members.
 */
export function getMemberTripCount(
  memberId: string,
  trips: readonly CorporateTrip[] = TRIPS,
): number {
  return trips.filter(
    (trip) =>
      trip.organizationId === ORGANIZATION.id && trip.requesterId === memberId,
  ).length;
}

/** Live summary counts derived from the current in-memory roster. */
export function getMemberSummary(
  members: readonly CorporateMember[] = MEMBERS,
): MemberSummary {
  return members.reduce<MemberSummary>(
    (summary, member) => ({
      total: summary.total + 1,
      active: summary.active + (member.status === "active" ? 1 : 0),
      pending: summary.pending + (member.status === "pending" ? 1 : 0),
      disabled: summary.disabled + (member.status === "disabled" ? 1 : 0),
      activeAdmins:
        summary.activeAdmins +
        (member.role === "admin" && member.status === "active" ? 1 : 0),
    }),
    {
      total: 0,
      active: 0,
      pending: 0,
      disabled: 0,
      activeAdmins: 0,
    },
  );
}

/**
 * Applies an in-memory account-status and case-insensitive name/email search.
 * Filter text is never written to URLs or Web Storage.
 */
export function filterMembers(
  filters: MemberFilters = DEFAULT_MEMBER_FILTERS,
  members: readonly CorporateMember[] = MEMBERS,
): CorporateMember[] {
  const query = filters.query.trim().toLowerCase();

  return members.filter((member) => {
    if (filters.status !== "all" && member.status !== filters.status) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      member.name.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query)
    );
  });
}

/**
 * True only for an active corporate admin when no other active admin remains.
 * Both demotion and disabling are blocked while this holds.
 */
export function isLastActiveAdmin(
  member: CorporateMember,
  members: readonly CorporateMember[] = MEMBERS,
): boolean {
  if (member.role !== "admin" || member.status !== "active") {
    return false;
  }

  const activeAdmins = members.filter(
    (item) => item.role === "admin" && item.status === "active",
  ).length;

  return activeAdmins <= 1;
}

export type MemberMutationError =
  | "fullNameTooShort"
  | "fullNameTooLong"
  | "invalidEmail"
  | "invalidRole"
  | "duplicateActive"
  | "duplicatePending"
  | "duplicateDisabled"
  | "memberNotFound"
  | "invalidTransition"
  | "lastActiveAdmin";

export interface MemberMutationSuccess {
  ok: true;
  members: CorporateMember[];
}

export interface MemberMutationFailure {
  ok: false;
  error: MemberMutationError;
}

export type MemberMutationResult =
  MemberMutationSuccess | MemberMutationFailure;

export interface InviteMemberInput {
  fullName?: string;
  email: string;
  role: CorporateRole;
}

const INVITATION_BASE_MS = Date.UTC(2026, 11, 22, 9, 0, 0);

function isCorporateRole(value: unknown): value is CorporateRole {
  return value === "admin" || value === "employee";
}

function duplicateError(status: MemberStatus): MemberMutationError {
  switch (status) {
    case "active":
      return "duplicateActive";
    case "pending":
      return "duplicatePending";
    case "disabled":
      return "duplicateDisabled";
  }
}

function nextInviteMemberId(members: readonly CorporateMember[]): string {
  const highest = members.reduce((max, member) => {
    const match = /^usr_nukhba_invite_(\d+)$/.exec(member.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `usr_nukhba_invite_${String(highest + 1).padStart(2, "0")}`;
}

function nextInvitedAt(members: readonly CorporateMember[]): string {
  const latest = members.reduce(
    (max, member) => {
      if (!member.invitedAt) {
        return max;
      }
      const parsed = Date.parse(member.invitedAt);
      return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    },
    INVITATION_BASE_MS - 60 * 60 * 1000,
  );

  return new Date(latest + 60 * 60 * 1000).toISOString().replace(".000Z", "Z");
}

function findMemberIndex(
  members: readonly CorporateMember[],
  memberId: string,
): number {
  return members.findIndex((member) => member.id === memberId);
}

function replaceMember(
  members: readonly CorporateMember[],
  index: number,
  nextMember: CorporateMember,
): CorporateMember[] {
  return members.map((member, currentIndex) =>
    currentIndex === index ? nextMember : member,
  );
}

/**
 * Validates and normalizes an invitation, rejects duplicate emails across all
 * member statuses and prepends a new pending member with a deterministic ID.
 */
export function inviteMember(
  members: readonly CorporateMember[],
  input: InviteMemberInput,
): MemberMutationResult {
  const fullName = input.fullName?.trim() ?? "";
  const fullNameIssue = validateFullName(fullName, { required: false });
  if (fullNameIssue === "tooShort") {
    return { ok: false, error: "fullNameTooShort" };
  }
  if (fullNameIssue === "tooLong") {
    return { ok: false, error: "fullNameTooLong" };
  }

  const email = normalizeMemberEmail(input.email);

  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "invalidEmail" };
  }

  if (!isCorporateRole(input.role)) {
    return { ok: false, error: "invalidRole" };
  }

  const duplicate = members.find(
    (member) => normalizeMemberEmail(member.email) === email,
  );
  if (duplicate) {
    return { ok: false, error: duplicateError(duplicate.status) };
  }

  const invitedAt = nextInvitedAt(members);
  const newMember: CorporateMember = {
    id: nextInviteMemberId(members),
    organizationId: ORGANIZATION.id,
    userId: null,
    name: fullName || email,
    displayName: fullName || null,
    email,
    role: input.role,
    status: "pending",
    tripCount: 0,
    isLastActiveAdmin: false,
    invitedAt,
    joinedAt: null,
    createdAt: invitedAt,
  };

  return { ok: true, members: [newMember, ...members] };
}

export function resendInvitation(
  members: readonly CorporateMember[],
  memberId: string,
): MemberMutationResult {
  const index = findMemberIndex(members, memberId);
  if (index < 0) {
    return { ok: false, error: "memberNotFound" };
  }

  const member = members[index]!;
  if (member.status !== "pending") {
    return { ok: false, error: "invalidTransition" };
  }

  return {
    ok: true,
    members: replaceMember(members, index, {
      ...member,
      invitedAt: nextInvitedAt(members),
    }),
  };
}

export function cancelInvitation(
  members: readonly CorporateMember[],
  memberId: string,
): MemberMutationResult {
  const index = findMemberIndex(members, memberId);
  if (index < 0) {
    return { ok: false, error: "memberNotFound" };
  }

  if (members[index]!.status !== "pending") {
    return { ok: false, error: "invalidTransition" };
  }

  return {
    ok: true,
    members: members.filter((member) => member.id !== memberId),
  };
}

export function changeMemberRole(
  members: readonly CorporateMember[],
  memberId: string,
  nextRole: CorporateRole,
): MemberMutationResult {
  if (!isCorporateRole(nextRole)) {
    return { ok: false, error: "invalidRole" };
  }

  const index = findMemberIndex(members, memberId);
  if (index < 0) {
    return { ok: false, error: "memberNotFound" };
  }

  const member = members[index]!;
  if (member.status !== "active") {
    return { ok: false, error: "invalidTransition" };
  }

  if (
    member.role === "admin" &&
    nextRole === "employee" &&
    isLastActiveAdmin(member, members)
  ) {
    return { ok: false, error: "lastActiveAdmin" };
  }

  if (member.role === nextRole) {
    return { ok: true, members: [...members] };
  }

  return {
    ok: true,
    members: replaceMember(members, index, { ...member, role: nextRole }),
  };
}

export function disableMember(
  members: readonly CorporateMember[],
  memberId: string,
): MemberMutationResult {
  const index = findMemberIndex(members, memberId);
  if (index < 0) {
    return { ok: false, error: "memberNotFound" };
  }

  const member = members[index]!;
  if (member.status !== "active") {
    return { ok: false, error: "invalidTransition" };
  }

  if (isLastActiveAdmin(member, members)) {
    return { ok: false, error: "lastActiveAdmin" };
  }

  return {
    ok: true,
    members: replaceMember(members, index, { ...member, status: "disabled" }),
  };
}

export function reactivateMember(
  members: readonly CorporateMember[],
  memberId: string,
): MemberMutationResult {
  const index = findMemberIndex(members, memberId);
  if (index < 0) {
    return { ok: false, error: "memberNotFound" };
  }

  const member = members[index]!;
  if (member.status !== "disabled") {
    return { ok: false, error: "invalidTransition" };
  }

  return {
    ok: true,
    members: replaceMember(members, index, { ...member, status: "active" }),
  };
}
