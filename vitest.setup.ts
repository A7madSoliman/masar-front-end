import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }
  if (typeof document !== "undefined") {
    try {
      document.cookie = "masar_auth_hint=; Max-Age=0; Path=/; SameSite=Lax";
    } catch {
      // Ignore cookie access errors in restricted environments.
    }
    delete document.documentElement?.dataset.authHint;
    delete document.documentElement?.dataset.bookingDraftStep;
  }
});
