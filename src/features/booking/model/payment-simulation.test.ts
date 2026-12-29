import { afterEach, describe, expect, it, vi } from "vitest";
import { isPaymentSimulationEnabled } from "./payment-simulation";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isPaymentSimulationEnabled", () => {
  it("defaults to false in production and true in development/test", () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(isPaymentSimulationEnabled()).toBe(false);

    vi.stubEnv("NODE_ENV", "development");
    expect(isPaymentSimulationEnabled()).toBe(true);

    vi.stubEnv("NODE_ENV", "test");
    expect(isPaymentSimulationEnabled()).toBe(true);
  });

  it("honors explicit true/false overrides regardless of NODE_ENV", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION", "true");
    expect(isPaymentSimulationEnabled()).toBe(true);

    vi.stubEnv("NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION", "  TRUE  ");
    expect(isPaymentSimulationEnabled()).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION", "false");
    expect(isPaymentSimulationEnabled()).toBe(false);
  });
});
