"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getGoogleClientId,
  initializeGoogleGsi,
  loadGoogleGsiScript,
  type GoogleAccountsIdApi,
} from "@/lib/auth/google-gsi";
import { cn } from "@/lib/utils";
import { GoogleAuthButton } from "./controls";
import type { AuthLabels } from "./simulation";

const MIN_GIS_BUTTON_WIDTH = 200;
const MAX_GIS_BUTTON_WIDTH = 400;

function clampButtonWidth(measuredWidth: number): number {
  if (!Number.isFinite(measuredWidth) || measuredWidth <= 0) {
    return 320;
  }
  return Math.max(
    MIN_GIS_BUTTON_WIDTH,
    Math.min(MAX_GIS_BUTTON_WIDTH, Math.floor(measuredWidth)),
  );
}

export interface GoogleSignInControlProps {
  labels: AuthLabels;
  locale?: string;
  surface?: "light" | "dark";
  busy: boolean;
  className?: string;
  onCredential: (idToken: string) => void | Promise<void>;
  onError: (message: string) => void;
}

type GisStatus = "idle" | "loading" | "ready" | "error";

/**
 * Renders the official Google Identity Services button when
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID is configured, and degrades cleanly to the
 * localized fallback button (with zero third-party script requests) when unset.
 */
export function GoogleSignInControl({
  labels,
  locale = "en",
  surface = "light",
  busy,
  className,
  onCredential,
  onError,
}: GoogleSignInControlProps) {
  const clientId = getGoogleClientId();
  const [status, setStatus] = useState<GisStatus>(() =>
    clientId ? "loading" : "idle",
  );
  const [retryCount, setRetryCount] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonHostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<GoogleAccountsIdApi | null>(null);
  const lastRenderedWidthRef = useRef<number | null>(null);
  const busyRef = useRef(busy);
  const inFlightRef = useRef(false);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const loadFailedMessageRef = useRef(labels.errors.googleLoadFailed);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    loadFailedMessageRef.current = labels.errors.googleLoadFailed;
  }, [labels.errors.googleLoadFailed]);

  const renderGsiButton = useCallback(
    (force = false) => {
      const api = apiRef.current;
      const host = buttonHostRef.current;
      const wrapper = containerRef.current;
      if (!api || !host || !wrapper) {
        return;
      }
      const nextWidth = clampButtonWidth(wrapper.getBoundingClientRect().width);
      if (!force && lastRenderedWidthRef.current === nextWidth) {
        return;
      }
      lastRenderedWidthRef.current = nextWidth;
      host.replaceChildren();
      api.renderButton(host, {
        type: "standard",
        theme: surface === "dark" ? "filled_black" : "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: nextWidth,
        locale,
      });
    },
    [locale, surface],
  );

  useEffect(() => {
    if (!clientId) {
      return;
    }

    let cancelled = false;
    let detachListener: (() => void) | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const handleCredential = (idToken: string) => {
      if (cancelled || busyRef.current || inFlightRef.current) {
        return;
      }
      inFlightRef.current = true;
      void Promise.resolve(onCredentialRef.current(idToken)).finally(() => {
        inFlightRef.current = false;
      });
    };

    void loadGoogleGsiScript(locale)
      .then((api) => {
        if (cancelled) {
          return;
        }
        apiRef.current = api;
        detachListener = initializeGoogleGsi(api, clientId, handleCredential);
        setStatus("ready");
        renderGsiButton(true);

        const wrapper = containerRef.current;
        if (wrapper && typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(() => {
            if (!cancelled) {
              renderGsiButton(false);
            }
          });
          resizeObserver.observe(wrapper);
        }
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        apiRef.current = null;
        lastRenderedWidthRef.current = null;
        setStatus("error");
      });

    return () => {
      cancelled = true;
      detachListener?.();
      resizeObserver?.disconnect();
    };
  }, [clientId, locale, renderGsiButton, retryCount]);

  if (!clientId) {
    return (
      <div
        data-google-signin-mode="fallback"
        className="flex min-h-10 w-full justify-center sm:min-h-[42px]"
      >
        <GoogleAuthButton
          labels={labels}
          surface={surface}
          busy={busy}
          className={className}
          onClick={() => onError(labels.errors.googleNotConfigured)}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      dir="ltr"
      data-google-signin-mode="gis"
      data-google-signin-status={status}
      aria-busy={busy || status === "loading" ? "true" : undefined}
      className={cn(
        "relative flex min-h-10 w-full items-center justify-center sm:min-h-[42px]",
        busy && "pointer-events-none opacity-60",
      )}
    >
      <div
        ref={buttonHostRef}
        className={cn(
          "flex w-full items-center justify-center",
          status !== "ready" && "hidden",
        )}
      />
      {status === "loading" ? (
        <GoogleAuthButton
          labels={labels}
          surface={surface}
          busy
          className={className}
          onClick={() => {}}
        />
      ) : null}
      {status === "error" ? (
        <GoogleAuthButton
          labels={labels}
          surface={surface}
          busy={busy}
          className={className}
          onClick={() => {
            onErrorRef.current(loadFailedMessageRef.current);
            lastRenderedWidthRef.current = null;
            setStatus("loading");
            setRetryCount((count) => count + 1);
          }}
        />
      ) : null}
    </div>
  );
}
