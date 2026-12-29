import type { Page } from "@playwright/test";

export interface MockGoogleGsiOptions {
  credential?: string;
  buttonLabel?: string;
  failLoad?: boolean;
}

/**
 * Intercepts https://accounts.google.com/gsi/client and serves a lightweight
 * deterministic mock implementation of window.google.accounts.id for E2E tests.
 */
export async function installMockGoogleGsi(
  page: Page,
  options: MockGoogleGsiOptions = {},
): Promise<{
  getScriptRequests: () => string[];
  setFailLoad: (fail: boolean) => void;
  setCredential: (token: string) => void;
}> {
  let failLoad = options.failLoad ?? false;
  let credential = options.credential ?? "e2e-mock-google-id-token";
  const buttonLabel = options.buttonLabel ?? "Continue with Google";
  const scriptRequests: string[] = [];

  await page.route("https://accounts.google.com/gsi/client*", async (route) => {
    scriptRequests.push(route.request().url());
    if (failLoad) {
      await route.abort("failed");
      return;
    }

    const script = `
      (() => {
        let activeCallback = null;
        window.google = {
          accounts: {
            id: {
              initialize(config) {
                activeCallback = config.callback;
              },
              renderButton(parent, options) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.setAttribute("data-google-gsi-mock-button", "true");
                btn.setAttribute("data-google-theme", options.theme || "outline");
                btn.setAttribute("data-google-locale", options.locale || "en");
                btn.style.width = Math.min(options.width || 320, 400) + "px";
                btn.style.height = "40px";
                btn.style.borderRadius = "9999px";
                btn.style.border = options.theme === "filled_black" ? "1px solid #3c4043" : "1px solid #dadce0";
                btn.style.background = options.theme === "filled_black" ? "#131314" : "#ffffff";
                btn.style.color = options.theme === "filled_black" ? "#e3e3e3" : "#1f1f1f";
                btn.style.fontWeight = "500";
                btn.style.fontSize = "14px";
                btn.style.cursor = "pointer";
                btn.textContent = ${JSON.stringify(buttonLabel)};
                btn.addEventListener("click", () => {
                  if (typeof activeCallback === "function") {
                    activeCallback({ credential: ${JSON.stringify(credential)} });
                  }
                });
                parent.replaceChildren(btn);
              },
            },
          },
        };
      })();
    `;

    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: script,
    });
  });

  return {
    getScriptRequests: () => [...scriptRequests],
    setFailLoad: (fail: boolean) => {
      failLoad = fail;
    },
    setCredential: (token: string) => {
      credential = token;
    },
  };
}
