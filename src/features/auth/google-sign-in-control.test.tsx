// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { GoogleSignInControl } from "./google-sign-in-control";

const CLIENT_ID = "test-client-id.apps.googleusercontent.com";
const labels = en.auth;

beforeEach(() => {
  document.head.innerHTML = "";
  delete window.google;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GoogleSignInControl", () => {
  it("renders fallback mode with zero third-party script tags when unconfigured", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const onCredential = vi.fn();
    const onError = vi.fn();

    const { container } = render(
      <GoogleSignInControl
        labels={labels}
        busy={false}
        onCredential={onCredential}
        onError={onError}
      />,
    );

    expect(
      container.querySelector('[data-google-signin-mode="fallback"]'),
    ).not.toBeNull();
    expect(document.head.querySelectorAll("script")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: labels.google }));
    expect(onError).toHaveBeenCalledWith(labels.errors.googleNotConfigured);
    expect(onCredential).not.toHaveBeenCalled();
  });

  it("renders official GIS button in configured mode and guards duplicate callbacks", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", CLIENT_ID);
    let capturedCallback!: (response: { credential?: string }) => void;
    let resolveCred!: () => void;
    const onCredential = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCred = resolve;
        }),
    );
    const onError = vi.fn();

    const mockApi = {
      initialize: vi.fn((config) => {
        capturedCallback = config.callback;
      }),
      renderButton: vi.fn((parent: HTMLElement) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Google Mock";
        parent.appendChild(btn);
      }),
    };
    window.google = { accounts: { id: mockApi } };

    const { container } = render(
      <GoogleSignInControl
        labels={labels}
        locale="ar"
        surface="dark"
        busy={false}
        onCredential={onCredential}
        onError={onError}
      />,
    );

    const wrapper = container.querySelector('[data-google-signin-mode="gis"]')!;
    expect(wrapper).toHaveAttribute("dir", "ltr");

    await waitFor(() => {
      expect(wrapper).toHaveAttribute("data-google-signin-status", "ready");
    });

    expect(mockApi.renderButton).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        type: "standard",
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text: "continue_with",
        locale: "ar",
      }),
    );

    capturedCallback({ credential: "google-id-token-1" });
    capturedCallback({ credential: "google-id-token-2" });
    expect(onCredential).toHaveBeenCalledTimes(1);
    expect(onCredential).toHaveBeenCalledWith("google-id-token-1");

    resolveCred();
    await waitFor(() => {
      expect(onError).not.toHaveBeenCalled();
    });
  });

  it("degrades to a retry button and reports googleLoadFailed when GIS script fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", CLIENT_ID);
    const onError = vi.fn();

    const { container } = render(
      <GoogleSignInControl
        labels={labels}
        locale="fr"
        busy={false}
        onCredential={vi.fn()}
        onError={onError}
      />,
    );

    const wrapper = container.querySelector('[data-google-signin-mode="gis"]')!;
    const firstScript = document.head.querySelector("script")!;
    firstScript.dispatchEvent(new Event("error"));

    await waitFor(() => {
      expect(wrapper).toHaveAttribute("data-google-signin-status", "error");
    });

    fireEvent.click(screen.getByRole("button", { name: labels.google }));
    expect(onError).toHaveBeenCalledWith(labels.errors.googleLoadFailed);

    const retryScript = document.head.querySelector("script")!;
    window.google = {
      accounts: {
        id: {
          initialize: vi.fn(),
          renderButton: vi.fn(),
        },
      },
    };
    retryScript.dispatchEvent(new Event("load"));

    await waitFor(() => {
      expect(wrapper).toHaveAttribute("data-google-signin-status", "ready");
    });
  });
});
