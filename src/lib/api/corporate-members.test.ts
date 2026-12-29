import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClientError } from "./client";
import {
  acceptCorporateInvitation,
  cancelCorporateMemberInvite,
  changeCorporateMemberRole,
  disableCorporateMember,
  inviteCorporateMember,
  listCorporateMembers,
  reactivateCorporateMember,
  resendCorporateMemberInvite,
} from "./corporate-members";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Corporate members & invite API client wrappers (BE-006)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("listCorporateMembers encodes pagination, status, and clamped search with optional org header", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: {
          summary: {
            total: 1,
            active: 1,
            pending: 0,
            disabled: 0,
            activeAdmins: 1,
          },
          members: [],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        },
      }),
    );

    await listCorporateMembers({
      page: 1,
      limit: 10,
      status: "pending",
      search: "  salma ",
      organizationId: ORG_ID,
    });

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(
      "http://localhost:4000/api/v1/corporate/members?page=1&limit=10&status=pending&search=salma",
    );
    expect(new Headers(init?.headers).get("X-Organization-Id")).toBe(ORG_ID);
  });

  it("inviteCorporateMember normalizes email and omits blank fullName to satisfy strict backend validation", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "success",
            data: { member: { id: MEMBER_ID }, summary: { total: 2 } },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "success",
            data: { member: { id: MEMBER_ID }, summary: { total: 3 } },
          },
          201,
        ),
      );

    await inviteCorporateMember(
      {
        email: "  New.User@Nukhba.Example ",
        role: "employee",
        fullName: "   ",
      },
      { organizationId: ORG_ID },
    );
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://localhost:4000/api/v1/corporate/members/invite",
    );
    expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("POST");
    expect(fetchSpy.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({
        email: "new.user@nukhba.example",
        role: "employee",
      }),
    );

    await inviteCorporateMember({
      email: "Nour@Nukhba.Example",
      role: "admin",
      fullName: "  Nour Adel  ",
      locale: "fr",
    });
    expect(fetchSpy.mock.calls[1]?.[1]?.body).toBe(
      JSON.stringify({
        email: "nour@nukhba.example",
        role: "admin",
        fullName: "Nour Adel",
        locale: "fr",
      }),
    );
  });

  it("calls resend, cancel, role patch, disable, and reactivate endpoints", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            member: { id: MEMBER_ID },
            expiresAt: "2027-01-05T00:00:00.000Z",
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { cancelledMemberId: MEMBER_ID, summary: { total: 1 } },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { member: { id: MEMBER_ID, role: "admin" }, summary: {} },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { member: { id: MEMBER_ID, status: "disabled" }, summary: {} },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { member: { id: MEMBER_ID, status: "active" }, summary: {} },
        }),
      );

    await resendCorporateMemberInvite(MEMBER_ID, { organizationId: ORG_ID });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      `http://localhost:4000/api/v1/corporate/members/${MEMBER_ID}/resend-invite`,
    );
    expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("POST");

    await cancelCorporateMemberInvite(MEMBER_ID, { organizationId: ORG_ID });
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(
      `http://localhost:4000/api/v1/corporate/members/${MEMBER_ID}/cancel-invite`,
    );

    await changeCorporateMemberRole(MEMBER_ID, "admin", {
      organizationId: ORG_ID,
    });
    expect(fetchSpy.mock.calls[2]?.[0]).toBe(
      `http://localhost:4000/api/v1/corporate/members/${MEMBER_ID}/role`,
    );
    expect(fetchSpy.mock.calls[2]?.[1]?.method).toBe("PATCH");
    expect(fetchSpy.mock.calls[2]?.[1]?.body).toBe(
      JSON.stringify({ role: "admin" }),
    );

    await disableCorporateMember(MEMBER_ID);
    expect(fetchSpy.mock.calls[3]?.[0]).toBe(
      `http://localhost:4000/api/v1/corporate/members/${MEMBER_ID}/disable`,
    );
    expect(fetchSpy.mock.calls[3]?.[1]?.method).toBe("POST");

    await reactivateCorporateMember(MEMBER_ID);
    expect(fetchSpy.mock.calls[4]?.[0]).toBe(
      `http://localhost:4000/api/v1/corporate/members/${MEMBER_ID}/reactivate`,
    );
    expect(fetchSpy.mock.calls[4]?.[1]?.method).toBe("POST");
  });

  it("acceptCorporateInvitation posts trimmed token without X-Organization-Id and propagates errors", async () => {
    const token = "a".repeat(64);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            membership: {
              memberId: MEMBER_ID,
              organizationId: ORG_ID,
              organizationName: "Nukhba Executive Group",
              role: "employee",
              status: "active",
              joinedAt: "2026-12-29T10:00:00.000Z",
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "fail",
            data: {
              code: "INVALID_OR_EXPIRED_INVITE",
              message: "Invitation token is invalid or has expired",
            },
          },
          400,
        ),
      );

    const result = await acceptCorporateInvitation({ token: `  ${token}  ` });
    expect(result.membership.organizationId).toBe(ORG_ID);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(
      "http://localhost:4000/api/v1/corporate/invitations/accept",
    );
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ token }));
    expect(new Headers(init?.headers).get("X-Organization-Id")).toBeNull();

    await expect(
      acceptCorporateInvitation({ token: "bad" }),
    ).rejects.toMatchObject<Partial<ApiClientError>>({
      statusCode: 400,
      code: "INVALID_OR_EXPIRED_INVITE",
    });
  });
});
