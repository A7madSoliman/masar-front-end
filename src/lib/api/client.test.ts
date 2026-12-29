import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  DEFAULT_API_BASE_URL,
  apiRequest,
  checkBackendHealth,
  getApiBaseUrl,
} from "./client";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("API client foundation", () => {
  it("resolves default, same-origin, production, and configured API base URLs", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    vi.stubEnv("NODE_ENV", "test");
    expect(getApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);

    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/");
    expect(getApiBaseUrl()).toBe("");

    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "///");
    expect(getApiBaseUrl()).toBe("");

    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(getApiBaseUrl()).toBe("");

    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.masar.example///");
    expect(getApiBaseUrl()).toBe("https://api.masar.example");
  });

  it("issues relative same-origin requests when NEXT_PUBLIC_API_BASE_URL is '/'", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({ status: "success", data: { user: null } }, 200),
      );

    await apiRequest("/api/v1/auth/me");
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("/api/v1/auth/me");
    expect(init?.credentials).toBe("include");
  });

  it("sends credentials: include and unwraps JSend success envelopes", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({ status: "success", data: { id: "usr_1" } }, 201),
      );

    const data = await apiRequest<{ id: string }>("/api/v1/auth/signup", {
      method: "POST",
      body: { email: "test@example.com" },
    });

    expect(data).toEqual({ id: "usr_1" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("http://localhost:4000/api/v1/auth/signup");
    expect(init?.credentials).toBe("include");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ email: "test@example.com" }));
    const headers = init?.headers as Headers;
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("maps JSend fail responses (including field errors) to ApiClientError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          status: "fail",
          data: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            fields: { email: ["Invalid email"] },
          },
        },
        400,
      ),
    );

    await expect(
      apiRequest("/api/v1/auth/login", { method: "POST", body: {} }),
    ).rejects.toEqual(
      expect.objectContaining({
        name: "ApiClientError",
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        fieldErrors: { email: ["Invalid email"] },
        isNetworkError: false,
      }),
    );
  });

  it("maps JSend error responses and network failures cleanly", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            status: "error",
            code: "INTERNAL_ERROR",
            message: "Internal server error",
          },
          500,
        ),
      )
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(apiRequest("/api/v1/auth/me")).rejects.toEqual(
      expect.objectContaining({
        statusCode: 500,
        code: "INTERNAL_ERROR",
        message: "Internal server error",
        isNetworkError: false,
      }),
    );

    await expect(apiRequest("/api/v1/auth/me")).rejects.toMatchObject({
      statusCode: 0,
      code: "NETWORK_ERROR",
      isNetworkError: true,
    });
  });

  it("checks backend health via GET /health with credentials included", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        data: {
          status: "ok",
          database: "connected",
          uptimeSeconds: 42,
          timestamp: "2026-12-26T20:00:00.000Z",
        },
      }),
    );

    const health = await checkBackendHealth();
    expect(health.status).toBe("ok");
    expect(health.database).toBe("connected");
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://localhost:4000/health",
      expect.objectContaining({ method: "GET", credentials: "include" }),
    );
  });

  it("rethrows AbortError without wrapping it as NETWORK_ERROR", async () => {
    const abortError = new DOMException("Aborted", "AbortError");
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(abortError);

    await expect(apiRequest("/api/v1/auth/me")).rejects.toBe(abortError);
    expect(abortError).not.toBeInstanceOf(ApiClientError);
  });

  it("merges custom per-request headers without dropping JSON or credential defaults", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({ status: "success", data: { ok: true } }, 201),
      );

    await apiRequest("/api/v1/booking/payments", {
      method: "POST",
      headers: {
        "Idempotency-Key": "pay-12345678",
        "X-Hold-Token": "guest-hmac-token",
      },
      body: { holdId: "hld-1" },
    });

    const [, init] = fetchSpy.mock.calls[0]!;
    expect(init?.credentials).toBe("include");
    const headers = init?.headers as Headers;
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Idempotency-Key")).toBe("pay-12345678");
    expect(headers.get("X-Hold-Token")).toBe("guest-hmac-token");
  });
});
