export interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

export interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  ux_mode?: "popup" | "redirect";
  itp_support?: boolean;
  use_fedcm_for_prompt?: boolean;
}

export interface GoogleRenderButtonOptions {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  width?: number;
  locale?: string;
}

export interface GoogleAccountsIdApi {
  initialize: (config: GoogleIdConfiguration) => void;
  renderButton: (
    parent: HTMLElement,
    options: GoogleRenderButtonOptions,
  ) => void;
  cancel?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

export const GOOGLE_GSI_SCRIPT_ORIGIN =
  "https://accounts.google.com/gsi/client";
export const GOOGLE_GSI_DEFAULT_TIMEOUT_MS = 8_000;
const GOOGLE_GSI_SCRIPT_ID = "masar-google-gsi-script";

export type GoogleCredentialListener = (idToken: string) => void;

let loadPromise: Promise<GoogleAccountsIdApi> | null = null;
let initializedClientId: string | null = null;
let activeListener: GoogleCredentialListener | null = null;

function getExistingGsiApi(): GoogleAccountsIdApi | null {
  if (typeof window === "undefined") {
    return null;
  }
  const api = window.google?.accounts?.id;
  if (
    api &&
    typeof api.initialize === "function" &&
    typeof api.renderButton === "function"
  ) {
    return api;
  }
  return null;
}

function removeScriptTag() {
  if (typeof document === "undefined") {
    return;
  }
  const existing = document.getElementById(GOOGLE_GSI_SCRIPT_ID);
  existing?.remove();
}

export function getGoogleClientId(): string | null {
  const value = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  return value && value.length > 0 ? value : null;
}

export function buildGoogleGsiScriptUrl(locale = "en"): string {
  return `${GOOGLE_GSI_SCRIPT_ORIGIN}?hl=${encodeURIComponent(locale)}`;
}

/**
 * Loads Google Identity Services lazily in the browser with singleton
 * deduplication, timeout handling, and clean failure recovery for retries.
 */
export function loadGoogleGsiScript(
  locale = "en",
  timeoutMs = GOOGLE_GSI_DEFAULT_TIMEOUT_MS,
): Promise<GoogleAccountsIdApi> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("Google GSI requires a browser context."));
  }

  const existingApi = getExistingGsiApi();
  if (existingApi) {
    return Promise.resolve(existingApi);
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<GoogleAccountsIdApi>((resolve, reject) => {
    let settled = false;

    const cleanupFailure = (error: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      loadPromise = null;
      initializedClientId = null;
      removeScriptTag();
      reject(error);
    };

    const timer = window.setTimeout(() => {
      cleanupFailure(new Error("Timed out loading Google Identity Services."));
    }, timeoutMs);

    const script = document.createElement("script");
    script.id = GOOGLE_GSI_SCRIPT_ID;
    script.src = buildGoogleGsiScriptUrl(locale);
    script.async = true;
    script.defer = true;

    script.addEventListener("load", () => {
      if (settled) return;
      const api = getExistingGsiApi();
      if (!api) {
        cleanupFailure(
          new Error("Google Identity Services did not initialize."),
        );
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      resolve(api);
    });

    script.addEventListener("error", () => {
      cleanupFailure(new Error("Failed to load Google Identity Services."));
    });

    document.head.appendChild(script);
  });

  return loadPromise;
}

/**
 * Initializes Google Identity Services once per clientId and routes credential
 * callbacks through a singleton dispatcher so client-side navigation between
 * /login, /signup, and /booking never triggers stale closures or duplicate init.
 */
export function initializeGoogleGsi(
  api: GoogleAccountsIdApi,
  clientId: string,
  onCredential: GoogleCredentialListener,
): () => void {
  activeListener = onCredential;

  if (initializedClientId !== clientId) {
    api.initialize({
      client_id: clientId,
      auto_select: false,
      cancel_on_tap_outside: true,
      ux_mode: "popup",
      itp_support: true,
      use_fedcm_for_prompt: false,
      callback: (response) => {
        const token = response.credential?.trim();
        if (!token) {
          return;
        }
        activeListener?.(token);
      },
    });
    initializedClientId = clientId;
  }

  return () => {
    if (activeListener === onCredential) {
      activeListener = null;
    }
  };
}
