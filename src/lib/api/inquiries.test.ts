import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClientError } from "./client";
import { createInquiry } from "./inquiries";

function mockJsonResponse(body: unknown, status = 201): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Inquiries API client wrapper (BE-007)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("posts a strict normalized payload with credentials include and returns the public inquiry DTO", async () => {
    const inquiry = {
      id: "b1f0c5b4-0000-4000-8000-000000000001",
      reference: "INQ-20261229-0001",
      topic: "corporate" as const,
      status: "new" as const,
      locale: "ar" as const,
      createdAt: "2026-12-29T16:00:00.000Z",
    };
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({ status: "success", data: { inquiry } }, 201),
      );

    const controller = new AbortController();
    const response = await createInquiry(
      {
        topic: "corporate",
        fullName: "  Salma Mansour  ",
        email: "  Salma@MASAR.Test ",
        phone: " +201001234567 ",
        countryCode: " +20 ",
        message: "  Line one\r\nLine two\rLine three  ",
        locale: "ar",
      },
      controller.signal,
    );

    expect(response).toEqual({ inquiry });
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/inquiries");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(init?.signal).toBe(controller.signal);
    expect(JSON.parse(String(init?.body))).toEqual({
      topic: "corporate",
      fullName: "Salma Mansour",
      email: "salma@masar.test",
      phone: "+201001234567",
      countryCode: "+20",
      message: "Line one\nLine two\nLine three",
      locale: "ar",
    });
  });

  it("defensively omits countryCode when undefined, blank, bare '+', or invalid", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        mockJsonResponse(
          {
            status: "success",
            data: {
              inquiry: {
                id: "b1f0c5b4-0000-4000-8000-000000000002",
                reference: "INQ-20261229-0002",
                topic: "general",
                status: "new",
                locale: "en",
                createdAt: "2026-12-29T16:05:00.000Z",
              },
            },
          },
          201,
        ),
      ),
    );

    for (const countryCode of [undefined, "", "   ", "+", "+0", "+12345"]) {
      await createInquiry({
        topic: "general",
        fullName: "Omar Hassan",
        email: "omar@example.com",
        phone: "+4915123456789",
        countryCode,
        message: "Airport pickup request for three guests.",
        locale: "en",
      });

      const lastBody = JSON.parse(
        String(fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1]?.[1]?.body),
      ) as Record<string, unknown>;
      expect(lastBody).not.toHaveProperty("countryCode");
    }
  });

  it("propagates 400 VALIDATION_ERROR, 429 RATE_LIMIT_EXCEEDED, 503 INQUIRY_REFERENCE_EXHAUSTED, and NETWORK_ERROR", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "fail",
            data: {
              code: "VALIDATION_ERROR",
              message: "Invalid request data",
              fields: { message: ["Message must be at most 2000 characters"] },
            },
          },
          400,
        ),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "fail",
            data: {
              code: "RATE_LIMIT_EXCEEDED",
              message: "Too many inquiries",
            },
          },
          429,
        ),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "error",
            code: "INQUIRY_REFERENCE_EXHAUSTED",
            message: "Unable to generate a unique inquiry reference",
          },
          503,
        ),
      )
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const payload = {
      topic: "general" as const,
      fullName: "Omar Hassan",
      email: "omar@example.com",
      phone: "+201001234567",
      countryCode: "+20",
      message: "Executive airport transfer inquiry.",
      locale: "en" as const,
    };

    await expect(createInquiry(payload)).rejects.toMatchObject<
      Partial<ApiClientError>
    >({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      fieldErrors: { message: ["Message must be at most 2000 characters"] },
    });

    await expect(createInquiry(payload)).rejects.toMatchObject<
      Partial<ApiClientError>
    >({
      statusCode: 429,
      code: "RATE_LIMIT_EXCEEDED",
    });

    await expect(createInquiry(payload)).rejects.toMatchObject<
      Partial<ApiClientError>
    >({
      statusCode: 503,
      code: "INQUIRY_REFERENCE_EXHAUSTED",
    });

    await expect(createInquiry(payload)).rejects.toMatchObject<
      Partial<ApiClientError>
    >({
      statusCode: 0,
      code: "NETWORK_ERROR",
      isNetworkError: true,
    });
  });
});
