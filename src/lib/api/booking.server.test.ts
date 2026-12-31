import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBookingFleetCapacityServer } from "./booking.server";

const SAMPLE_FLEET = {
  maxPassengers: 6,
  maxLuggage: 5,
  classes: [
    { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
    { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
    { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("booking.server fleet capacity loader", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns fleet capacity from the server loader without setting cache: no-store", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BACKEND_INTERNAL_URL", "https://masar-back-end.vercel.app");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: SAMPLE_FLEET }),
      );

    const result = await fetchBookingFleetCapacityServer();
    expect(result).toEqual(SAMPLE_FLEET);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(
      "https://masar-back-end.vercel.app/api/v1/booking/fleet-capacity",
    );
    expect(init?.method).toBe("GET");
    expect(init?.cache).not.toBe("no-store");
  });

  it("degrades safely to null when the backend origin is unset, unreachable, or returns invalid data", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BACKEND_INTERNAL_URL", "");
    expect(await fetchBookingFleetCapacityServer()).toBeNull();

    vi.stubEnv("BACKEND_INTERNAL_URL", "https://masar-back-end.vercel.app");
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("boom"));
    expect(await fetchBookingFleetCapacityServer()).toBeNull();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { maxPassengers: "x" } }),
    );
    expect(await fetchBookingFleetCapacityServer()).toBeNull();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "fail", data: {} }),
    );
    expect(await fetchBookingFleetCapacityServer()).toBeNull();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("upstream error", { status: 500 }),
    );
    expect(await fetchBookingFleetCapacityServer()).toBeNull();
  });
});
