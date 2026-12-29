import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClientError } from "./client";
import {
  getCorporateOverview,
  getCorporateStatementDetail,
  getCorporateTripDetail,
  listCorporateStatements,
  listCorporateTrips,
  MAX_CORPORATE_SEARCH_LENGTH,
} from "./corporate";

const ORG_ID = "11111111-1111-4111-8111-111111111111";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Corporate API client wrappers (BE-006)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("getCorporateOverview omits X-Organization-Id for single-org calls and attaches it when provided", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            organization: { id: ORG_ID, name: "Nukhba" },
            membership: {
              id: "22222222-2222-4222-8222-222222222222",
              organizationId: ORG_ID,
              role: "admin",
              status: "active",
              name: "Layla",
              email: "layla@nukhba.example",
              joinedAt: null,
            },
            month: "2026-12",
            summary: {
              totalTrips: 1,
              activeTrips: 1,
              completedTrips: 0,
              cancelledTrips: 0,
              monthlyPaidSpendCents: 18000,
              currency: "USD",
            },
            recentTrips: [],
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            organization: { id: ORG_ID, name: "Nukhba" },
            membership: {
              id: "22222222-2222-4222-8222-222222222222",
              organizationId: ORG_ID,
              role: "employee",
              status: "active",
              name: "Omar",
              email: "omar@nukhba.example",
              joinedAt: null,
            },
            month: "2026-11",
            summary: {
              totalTrips: 0,
              activeTrips: 0,
              completedTrips: 0,
              cancelledTrips: 0,
            },
            recentTrips: [],
          },
        }),
      );

    await getCorporateOverview();
    const [firstUrl, firstInit] = fetchSpy.mock.calls[0]!;
    expect(firstUrl).toBe("http://localhost:4000/api/v1/corporate/overview");
    expect(firstInit?.credentials).toBe("include");
    expect(new Headers(firstInit?.headers).get("X-Organization-Id")).toBeNull();

    await getCorporateOverview({ month: "2026-11", organizationId: ORG_ID });
    const [secondUrl, secondInit] = fetchSpy.mock.calls[1]!;
    expect(secondUrl).toBe(
      "http://localhost:4000/api/v1/corporate/overview?month=2026-11",
    );
    expect(new Headers(secondInit?.headers).get("X-Organization-Id")).toBe(
      ORG_ID,
    );
  });

  it("listCorporateTrips encodes filters, omits defaults, clamps search to 100 chars, and forwards X-Organization-Id", async () => {
    const overlong = `  ${"a".repeat(140)}  `;
    const clamped = "a".repeat(MAX_CORPORATE_SEARCH_LENGTH);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            trips: [],
            availableMonths: ["2026-12"],
            pagination: { page: 2, limit: 10, total: 15, totalPages: 2 },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            trips: [],
            availableMonths: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      );

    await listCorporateTrips({
      page: 2,
      limit: 10,
      month: "2026-12",
      status: "completed",
      search: overlong,
      sort: "bookedAt_desc",
      organizationId: ORG_ID,
    });
    const [firstUrl, firstInit] = fetchSpy.mock.calls[0]!;
    expect(firstUrl).toBe(
      `http://localhost:4000/api/v1/corporate/trips?page=2&limit=10&month=2026-12&status=completed&search=${clamped}&sort=bookedAt_desc`,
    );
    expect(new Headers(firstInit?.headers).get("X-Organization-Id")).toBe(
      ORG_ID,
    );

    await listCorporateTrips({ month: "all", status: "all", search: "   " });
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(
      "http://localhost:4000/api/v1/corporate/trips",
    );
  });

  it("getCorporateTripDetail fetches encoded reference with optional org header and AbortSignal", async () => {
    const controller = new AbortController();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: { trip: { reference: "MSR-20261218-0007" } },
      }),
    );

    await getCorporateTripDetail("MSR-20261218-0007", {
      organizationId: ORG_ID,
      signal: controller.signal,
    });
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(
      "http://localhost:4000/api/v1/corporate/trips/MSR-20261218-0007",
    );
    expect(init?.signal).toBe(controller.signal);
    expect(new Headers(init?.headers).get("X-Organization-Id")).toBe(ORG_ID);
  });

  it("listCorporateStatements and getCorporateStatementDetail hit statement endpoints and propagate JSend errors", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: {
            organization: { id: ORG_ID, name: "Nukhba", taxId: "123-456-789" },
            latestStatement: null,
            availablePeriods: ["2026-12"],
            statements: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "fail",
            data: {
              code: "STATEMENT_NOT_FOUND",
              message: "Corporate expense statement was not found",
            },
          },
          404,
        ),
      );

    await listCorporateStatements({
      page: 1,
      limit: 10,
      period: "2026-12",
      search: "STM-2026-12",
      organizationId: ORG_ID,
    });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://localhost:4000/api/v1/corporate/statements?page=1&limit=10&period=2026-12&search=STM-2026-12",
    );

    await expect(
      getCorporateStatementDetail("STM-2025-01", { organizationId: ORG_ID }),
    ).rejects.toMatchObject<Partial<ApiClientError>>({
      statusCode: 404,
      code: "STATEMENT_NOT_FOUND",
    });
  });
});
