import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createBookingHold,
  getBookingFleetCapacity,
  getBookingHold,
  isValidBookingFleetCapacity,
  releaseBookingHold,
  revalidateBookingSelection,
  searchBookingFleet,
  submitBookingPayment,
} from "./booking";
import { ApiClientError } from "./client";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Booking API client wrappers (BE-003 & BE-004)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("getBookingFleetCapacity fetches GET /api/v1/booking/fleet-capacity and rejects invalid payloads", async () => {
    const data = {
      maxPassengers: 6,
      maxLuggage: 5,
      classes: [
        { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
        { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
        { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
      ],
    };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data,
      }),
    );

    const result = await getBookingFleetCapacity();
    expect(result).toEqual(data);
    expect(isValidBookingFleetCapacity(data)).toBe(true);
    expect(isValidBookingFleetCapacity({ ...data, maxPassengers: -1 })).toBe(
      false,
    );
    expect(
      isValidBookingFleetCapacity({
        ...data,
        classes: [{ slug: " ", maxPassengers: 3, maxLuggage: 2 }],
      }),
    ).toBe(false);
    expect(
      isValidBookingFleetCapacity({ ...data, classes: "not-an-array" }),
    ).toBe(false);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/booking/fleet-capacity");
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("include");

    fetchSpy.mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: { ...data, maxPassengers: -1 },
      }),
    );
    const rejection = await getBookingFleetCapacity().catch((error) => error);
    expect(rejection).toBeInstanceOf(ApiClientError);
    expect(rejection).toMatchObject({
      statusCode: 200,
      code: "INVALID_RESPONSE",
    });
  });

  it("searchBookingFleet posts to /api/v1/booking/search with credentials", async () => {
    const payload = {
      service: "pointToPoint" as const,
      timing: "scheduled" as const,
      pickupLocation: "Cairo Airport",
      dropoffLocation: "Zamalek",
      scheduledAt: "2028-07-10T12:00:00+02:00",
      passengers: 2,
      luggage: 1,
    };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: { resultStatus: "ready", classes: [] },
      }),
    );

    const result = await searchBookingFleet(payload);
    expect(result).toEqual({ resultStatus: "ready", classes: [] });

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/booking/search");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(init?.body).toBe(JSON.stringify(payload));
  });

  it("revalidateBookingSelection posts to /api/v1/booking/revalidate", async () => {
    const payload = {
      service: "pointToPoint" as const,
      timing: "onDemand" as const,
      pickupLocation: "Maadi",
      dropoffLocation: "Smart Village",
      passengers: 1,
      luggage: 0,
      vehicleClassId: "executive-sedan",
      expectedFareCents: 11200,
    };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: { revalidationStatus: "valid", fareCents: 11200 },
      }),
    );

    const result = await revalidateBookingSelection(payload);
    expect(result.revalidationStatus).toBe("valid");

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/booking/revalidate");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
  });

  it("createBookingHold posts to /api/v1/booking/holds", async () => {
    const payload = {
      service: "pointToPoint" as const,
      timing: "scheduled" as const,
      pickupLocation: "Cairo Airport",
      dropoffLocation: "Zamalek",
      scheduledAt: "2028-07-10T12:00:00+02:00",
      passengers: 2,
      luggage: 1,
      vehicleClassId: "executive-sedan",
      scope: "personal" as const,
      contactName: "Tarek",
      contactEmail: "tarek@example.com",
      contactPhone: "+201005551234",
    };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          status: "success",
          data: {
            hold: { id: "hld-1", status: "active" },
            guestHoldToken: "tok_guest",
          },
        },
        201,
      ),
    );

    const result = await createBookingHold(payload);
    expect(result.hold.id).toBe("hld-1");
    expect(result.guestHoldToken).toBe("tok_guest");

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/booking/holds");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
  });

  it("getBookingHold sends X-Hold-Token when guestHoldToken is supplied and omits it otherwise", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { hold: { id: "hld/1" } },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          data: { hold: { id: "hld-2" } },
        }),
      );

    await getBookingHold("hld/1", "guest-secret-token");
    await getBookingHold("hld-2");

    const [url1, init1] = fetchSpy.mock.calls[0]!;
    expect(url1).toBe("http://localhost:4000/api/v1/booking/holds/hld%2F1");
    expect(init1?.method).toBe("GET");
    expect(init1?.credentials).toBe("include");
    expect((init1?.headers as Headers).get("X-Hold-Token")).toBe(
      "guest-secret-token",
    );

    const [url2, init2] = fetchSpy.mock.calls[1]!;
    expect(url2).toBe("http://localhost:4000/api/v1/booking/holds/hld-2");
    expect((init2?.headers as Headers).get("X-Hold-Token")).toBeNull();
  });

  it("releaseBookingHold sends DELETE with X-Hold-Token and keepalive option", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: {
          id: "hld-1",
          status: "released",
          releasedAt: "2028-07-10T09:00:00.000Z",
        },
      }),
    );

    const result = await releaseBookingHold("hld-1", "guest-tok", {
      keepalive: true,
    });
    expect(result.status).toBe("released");

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/booking/holds/hld-1");
    expect(init?.method).toBe("DELETE");
    expect(init?.credentials).toBe("include");
    expect(init?.keepalive).toBe(true);
    expect((init?.headers as Headers).get("X-Hold-Token")).toBe("guest-tok");
  });

  it("submitBookingPayment sends Idempotency-Key and optional X-Hold-Token headers", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          status: "success",
          data: {
            bookingReference: "MSR-20280710-0001",
            paymentStatus: "paid",
            idempotentReplay: false,
          },
        },
        201,
      ),
    );

    const result = await submitBookingPayment(
      {
        holdId: "hld-1",
        paymentMethod: { type: "card", brand: "visa", last4: "4242" },
        simulateOutcome: "success",
      },
      { idempotencyKey: "pay-11111111-2222", guestHoldToken: "guest-tok" },
    );
    expect(result.bookingReference).toBe("MSR-20280710-0001");

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/booking/payments");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    const headers = init?.headers as Headers;
    expect(headers.get("Idempotency-Key")).toBe("pay-11111111-2222");
    expect(headers.get("X-Hold-Token")).toBe("guest-tok");
  });

  it("surfaces 402, 409, 410, and 422 JSend failures as typed ApiClientError", async () => {
    const cases = [
      { status: 402, code: "PAYMENT_FAILED", message: "Declined" },
      { status: 409, code: "IDEMPOTENCY_CONFLICT", message: "Key reused" },
      { status: 410, code: "HOLD_EXPIRED", message: "Hold expired" },
      {
        status: 422,
        code: "MODEL_NOT_ALLOWED_FOR_ON_DEMAND",
        message: "Class only",
      },
    ];

    for (const item of cases) {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "fail",
            data: { code: item.code, message: item.message },
          },
          item.status,
        ),
      );

      await expect(
        submitBookingPayment(
          { holdId: "hld-1" },
          { idempotencyKey: `pay-${item.status}-test` },
        ),
      ).rejects.toSatisfy(
        (error: unknown) =>
          error instanceof ApiClientError &&
          error.statusCode === item.status &&
          error.code === item.code &&
          error.message === item.message,
      );
    }
  });
});
