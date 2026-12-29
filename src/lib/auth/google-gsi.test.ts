// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CLIENT_ID = "test-client-id.apps.googleusercontent.com";

beforeEach(() => {
  vi.resetModules();
  document.head.innerHTML = "";
  delete window.google;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("google-gsi loader", () => {
  it("reads and trims NEXT_PUBLIC_GOOGLE_CLIENT_ID cleanly", async () => {
    const { getGoogleClientId } = await import("./google-gsi");

    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    expect(getGoogleClientId()).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "   ");
    expect(getGoogleClientId()).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", `  ${CLIENT_ID}  `);
    expect(getGoogleClientId()).toBe(CLIENT_ID);
  });

  it("builds a locale-aware GIS script URL", async () => {
    const { buildGoogleGsiScriptUrl } = await import("./google-gsi");
    expect(buildGoogleGsiScriptUrl("ar")).toBe(
      "https://accounts.google.com/gsi/client?hl=ar",
    );
    expect(buildGoogleGsiScriptUrl("fr")).toBe(
      "https://accounts.google.com/gsi/client?hl=fr",
    );
  });

  it("deduplicates concurrent script loads and resolves with window.google.accounts.id", async () => {
    const { loadGoogleGsiScript } = await import("./google-gsi");
    const mockApi = { initialize: vi.fn(), renderButton: vi.fn() };

    const first = loadGoogleGsiScript("en");
    const second = loadGoogleGsiScript("en");

    const scripts = document.head.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0]!.src).toBe(
      "https://accounts.google.com/gsi/client?hl=en",
    );

    window.google = { accounts: { id: mockApi } };
    scripts[0]!.dispatchEvent(new Event("load"));

    await expect(first).resolves.toBe(mockApi);
    await expect(second).resolves.toBe(mockApi);
  });

  it("cleans up on script error and allows a fresh retry", async () => {
    const { loadGoogleGsiScript } = await import("./google-gsi");
    const first = loadGoogleGsiScript("en");
    const failedScript = document.head.querySelector("script")!;
    failedScript.dispatchEvent(new Event("error"));

    await expect(first).rejects.toThrow(/Failed to load/);
    expect(document.head.querySelectorAll("script")).toHaveLength(0);

    const mockApi = { initialize: vi.fn(), renderButton: vi.fn() };
    const retry = loadGoogleGsiScript("en");
    const retryScript = document.head.querySelector("script")!;
    window.google = { accounts: { id: mockApi } };
    retryScript.dispatchEvent(new Event("load"));

    await expect(retry).resolves.toBe(mockApi);
  });

  it("rejects and cleans up on script load timeout", async () => {
    vi.useFakeTimers();
    const { loadGoogleGsiScript } = await import("./google-gsi");
    const pending = loadGoogleGsiScript("en", 2500);

    vi.advanceTimersByTime(2500);

    await expect(pending).rejects.toThrow(/Timed out/);
    expect(document.head.querySelectorAll("script")).toHaveLength(0);
  });

  it("initializes once per clientId and routes callbacks to the latest active listener", async () => {
    const { initializeGoogleGsi } = await import("./google-gsi");
    let capturedCallback!: (res: { credential?: string }) => void;
    const mockApi = {
      initialize: vi.fn((config) => {
        capturedCallback = config.callback;
      }),
      renderButton: vi.fn(),
    };

    const firstListener = vi.fn();
    const secondListener = vi.fn();

    const detachFirst = initializeGoogleGsi(mockApi, CLIENT_ID, firstListener);
    const detachSecond = initializeGoogleGsi(
      mockApi,
      CLIENT_ID,
      secondListener,
    );

    expect(mockApi.initialize).toHaveBeenCalledTimes(1);
    expect(mockApi.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: CLIENT_ID,
        auto_select: false,
        cancel_on_tap_outside: true,
        ux_mode: "popup",
        itp_support: true,
        use_fedcm_for_prompt: false,
      }),
    );

    capturedCallback({ credential: "  tok-123  " });
    expect(firstListener).not.toHaveBeenCalled();
    expect(secondListener).toHaveBeenCalledWith("tok-123");

    detachFirst();
    capturedCallback({ credential: "tok-456" });
    expect(secondListener).toHaveBeenCalledWith("tok-456");

    detachSecond();
    capturedCallback({ credential: "tok-789" });
    expect(secondListener).toHaveBeenCalledTimes(2);
  });
});
