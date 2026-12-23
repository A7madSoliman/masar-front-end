"use client";

import { useSyncExternalStore } from "react";
import {
  getErrorFallbackCopy,
  resolveFallbackLocale,
  type FallbackLocale,
} from "@/lib/i18n/fallback-copy";

export interface GlobalErrorProps {
  error: unknown;
  reset: () => void;
  retry?: () => void;
}

function subscribeToNothing() {
  return () => {};
}

function getClientLocale(): FallbackLocale {
  if (typeof window === "undefined") return "ar";
  return resolveFallbackLocale(window.location.pathname.split("/")[1]);
}

function getServerLocale(): FallbackLocale {
  return "ar";
}

/**
 * Self-contained root fallback for errors outside route segments. It owns the
 * html/body document, uses inline styles only and never exposes error details.
 */
export default function GlobalError({ reset, retry }: GlobalErrorProps) {
  const locale = useSyncExternalStore(
    subscribeToNothing,
    getClientLocale,
    getServerLocale,
  );
  const copy = getErrorFallbackCopy(locale);
  const direction = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={direction}>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#000000",
          color: "#fdfdfd",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <main
          id="main-content"
          tabIndex={-1}
          data-global-error
          style={{
            width: "100%",
            maxWidth: "32rem",
            textAlign: "start",
            border: "1px solid rgba(219, 184, 130, 0.45)",
            borderRadius: "16px",
            padding: "28px",
            backgroundColor: "#0e0e0e",
            boxShadow:
              "0 0 0 1px rgba(219, 184, 130, 0.24), 0 10px 30px rgba(0, 0, 0, 0.5)",
          }}
        >
          <p
            style={{
              margin: 0,
              color: "#dbb882",
              fontSize: "12px",
              fontWeight: 600,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            {copy.eyebrow}
          </p>
          <h1
            style={{
              margin: "10px 0 0",
              fontFamily: "Georgia, serif",
              fontSize: "1.75rem",
              lineHeight: 1.35,
            }}
          >
            {copy.title}
          </h1>
          <p
            style={{
              margin: "10px 0 0",
              color: "#b1b4b6",
              fontSize: "0.95rem",
              lineHeight: 1.6,
            }}
          >
            {copy.description}
          </p>
          <button
            type="button"
            autoFocus
            onClick={() => (retry ?? reset)()}
            style={{
              marginTop: "24px",
              minHeight: "48px",
              width: "100%",
              border: "1px solid transparent",
              borderRadius: "9999px",
              padding: "0 24px",
              background:
                "linear-gradient(90deg, #bf904e 0%, #d6b373 68%, #c39553 100%)",
              color: "#13100d",
              fontSize: "1rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {copy.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
