import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelAccountBooking,
  changeAccountPassword,
  getAccountBookingDetail,
  getAccountOverview,
  getAccountProfile,
  getAccountReceiptDetail,
  listAccountBookings,
  listAccountReceipts,
  updateAccountProfile,
} from "./account";
import type { ApiClientError } from "./client";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Account API client wrappers (BE-005)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("getAccountOverview fetches GET /api/v1/account/overview with credentials", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: {
          summary: {
            totalBookings: 2,
            upcomingBookings: 1,
            completedBookings: 1,
            cancelledBookings: 0,
          },
          nextUpcomingBooking: null,
          recentBookings: [],
        },
      }),
    );

    const result = await getAccountOverview();
    expect(result.summary.totalBookings).toBe(2);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/account/overview");
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("include");
  });

  it("listAccountBookings encodes query params and omits default status=all and blank search", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            bookings: [],
            pagination: { page: 2, limit: 10, total: 12, totalPages: 2 },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            bookings: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      );

    await listAccountBookings({
      page: 2,
      limit: 10,
      status: "booked",
      search: "  airport ",
      sort: "scheduledAt_asc",
    });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://localhost:4000/api/v1/account/bookings?page=2&limit=10&status=booked&search=airport&sort=scheduledAt_asc",
    );

    await listAccountBookings({
      status: "all",
      search: "   ",
    });
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(
      "http://localhost:4000/api/v1/account/bookings",
    );
  });

  it("clamps search query to MAX_ACCOUNT_SEARCH_LENGTH (100) for bookings and receipts", async () => {
    const overlong = `  ${"x".repeat(140)}  `;
    const expected = "x".repeat(100);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            bookings: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            receipts: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      );

    await listAccountBookings({ search: overlong });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      `http://localhost:4000/api/v1/account/bookings?search=${expected}`,
    );

    await listAccountReceipts({ search: overlong });
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(
      `http://localhost:4000/api/v1/account/receipts?search=${expected}`,
    );
  });

  it("getAccountBookingDetail encodes reference path segment", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: { booking: { reference: "MSR-20261228-1001" }, receipt: null },
      }),
    );

    await getAccountBookingDetail("MSR-20261228-1001");
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://localhost:4000/api/v1/account/bookings/MSR-20261228-1001",
    );
  });

  it("cancelAccountBooking sends POST /api/v1/account/bookings/:ref/cancel with no body and credentials", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            booking: {
              reference: "MSR-20261228-1001",
              status: "cancelled",
              paymentStatus: "paid",
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "fail",
            data: {
              code: "DEMO_ACCOUNT_RESTRICTED",
              message: "Restricted",
            },
          },
          403,
        ),
      );

    const res = await cancelAccountBooking(" MSR-20261228-1001 ");
    expect(res.booking.status).toBe("cancelled");
    expect(res.booking.paymentStatus).toBe("paid");
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(
      "http://localhost:4000/api/v1/account/bookings/MSR-20261228-1001/cancel",
    );
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(init?.body).toBeUndefined();

    await expect(
      cancelAccountBooking("MSR-20261228-1001"),
    ).rejects.toMatchObject<Partial<ApiClientError>>({
      statusCode: 403,
      code: "DEMO_ACCOUNT_RESTRICTED",
    });
  });

  it("listAccountReceipts and getAccountReceiptDetail call receipt endpoints", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            receipts: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { receipt: { receiptReference: "RCP-202612-1001" } },
        }),
      );

    await listAccountReceipts({ page: 1, limit: 10, search: "RCP-202612" });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://localhost:4000/api/v1/account/receipts?page=1&limit=10&search=RCP-202612",
    );

    await getAccountReceiptDetail("RCP-202612-1001");
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(
      "http://localhost:4000/api/v1/account/receipts/RCP-202612-1001",
    );
  });

  it("getAccountProfile and updateAccountProfile call /api/v1/account/profile", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            profile: { id: "u1", fullName: "Nour", phone: null },
            summary: {
              totalBookings: 0,
              upcomingBookings: 0,
              completedBookings: 0,
              cancelledBookings: 0,
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            profile: { id: "u1", fullName: "Nour Hassan", phone: null },
          },
        }),
      );

    await getAccountProfile();
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://localhost:4000/api/v1/account/profile",
    );

    await updateAccountProfile({ fullName: "Nour Hassan", phone: null });
    const [url, init] = fetchSpy.mock.calls[1]!;
    expect(url).toBe("http://localhost:4000/api/v1/account/profile");
    expect(init?.method).toBe("PATCH");
    expect(init?.body).toBe(
      JSON.stringify({ fullName: "Nour Hassan", phone: null }),
    );
  });

  it("changeAccountPassword posts to /api/v1/account/change-password and propagates JSend errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          status: "fail",
          data: {
            code: "PASSWORD_CHANGED_CONCURRENTLY",
            message: "Password changed concurrently",
          },
        },
        409,
      ),
    );

    await expect(
      changeAccountPassword({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2!",
        confirmPassword: "NewPassword2!",
      }),
    ).rejects.toMatchObject<Partial<ApiClientError>>({
      statusCode: 409,
      code: "PASSWORD_CHANGED_CONCURRENTLY",
    });
  });
});
