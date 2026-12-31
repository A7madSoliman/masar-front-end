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
});
