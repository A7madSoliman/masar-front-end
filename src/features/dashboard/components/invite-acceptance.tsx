"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Building2, LogIn, MailCheck, UserPlus, UserRound } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useOptionalAuthSession } from "@/features/auth/session-context";
import { acceptCorporateInvitation } from "@/lib/api/corporate-members";
import {
  clearInviteToken,
  isValidInviteToken,
  readInviteToken,
  saveInviteToken,
} from "@/lib/auth/invite-handoff";
import { buildInviteReturnPath } from "@/lib/auth/return-path";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import { useWorkspaceSessionGuard } from "../hooks/use-workspace-session-guard";
import { mapAcceptInviteApiError } from "../model/corporate-errors";
import { fillTemplate } from "../model/format";
import { useOptionalCorporateWorkspace } from "./workspace-context";

type AcceptInviteLabels = AppMessages["dashboard"]["acceptInvite"];

function createUrlTokenStore() {
  let token = "";
  const listeners = new Set<() => void>();
  return {
    subscribe: (onChange: () => void) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    getSnapshot: () => token,
    set: (nextToken: string) => {
      if (token === nextToken) {
        return;
      }
      token = nextToken;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function getServerUrlToken(): string {
  return "";
}

function subscribeNoop() {
  return () => {};
}

function getStoredInviteSnapshot(): string {
  return readInviteToken();
}

function getServerStoredSnapshot(): string {
  return "";
}

/**
 * Corporate invitation acceptance screen (`POST /api/v1/corporate/invitations/accept`).
 * Hydrates a one-shot `?token=...` query parameter into React memory on mount
 * and immediately scrubs the token from the URL via `history.replaceState`.
 * Only persists a validated 64-hex token into sessionStorage when the visitor
 * is logged out so Sign In / Sign Up returns with the token prefilled.
 */
export function InviteAcceptance({
  labels,
  locale = "ar",
}: {
  labels: AcceptInviteLabels;
  locale?: string;
}) {
  const session = useOptionalAuthSession();
  const workspace = useOptionalCorporateWorkspace();
  const router = useRouter();
  const { handleUnauthorized, isMountedRef } = useWorkspaceSessionGuard();

  const [urlTokenStore] = useState(createUrlTokenStore);
  const hydratedUrlToken = useSyncExternalStore(
    urlTokenStore.subscribe,
    urlTokenStore.getSnapshot,
    getServerUrlToken,
  );
  const storedToken = useSyncExternalStore(
    subscribeNoop,
    getStoredInviteSnapshot,
    getServerStoredSnapshot,
  );

  const [dismissedSavedToken, setDismissedSavedToken] = useState(false);
  const [editedToken, setEditedToken] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [alreadyActive, setAlreadyActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const tokenId = useId();
  const tokenRef = useRef<HTMLInputElement>(null);
  const initialUrlTokenRef = useRef("");
  const scrubbedUrlRef = useRef(false);

  const activeSavedToken = dismissedSavedToken ? "" : storedToken;
  const effectivePrefillToken = hydratedUrlToken || activeSavedToken;
  const token = editedToken ?? effectivePrefillToken;
  const hasPreservedToken =
    !dismissedSavedToken &&
    (isValidInviteToken(hydratedUrlToken) ||
      isValidInviteToken(activeSavedToken));

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    if (scrubbedUrlRef.current) {
      if (
        initialUrlTokenRef.current &&
        urlTokenStore.getSnapshot() !== initialUrlTokenRef.current
      ) {
        urlTokenStore.set(initialUrlTokenRef.current);
      }
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("token")?.trim();
    if (urlToken) {
      scrubbedUrlRef.current = true;
      initialUrlTokenRef.current = urlToken;
      urlTokenStore.set(urlToken);
      params.delete("token");
      const remaining = params.toString();
      const cleanUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", cleanUrl);
    }
  }, [urlTokenStore]);

  // Persist ONLY when visitor is not authenticated (keep zero storage writes for logged-in users).
  useEffect(() => {
    if (
      session?.status === "unauthenticated" &&
      hydratedUrlToken &&
      !dismissedSavedToken
    ) {
      saveInviteToken(hydratedUrlToken);
    }
  }, [session?.status, hydratedUrlToken, dismissedSavedToken]);

  const authenticatedUser =
    session?.status === "authenticated" ? session.user : null;

  function handleDismissSavedToken() {
    clearInviteToken();
    initialUrlTokenRef.current = "";
    urlTokenStore.set("");
    setEditedToken("");
    setDismissedSavedToken(true);
    setTokenError(undefined);
    setFormError(null);
  }

  function handlePersistForAuth() {
    if (hydratedUrlToken && !dismissedSavedToken) {
      saveInviteToken(hydratedUrlToken);
    }
  }

  if (!authenticatedUser) {
    const returnNext = hasPreservedToken ? buildInviteReturnPath(locale) : null;
    const loginHref = returnNext
      ? ({ pathname: "/login", query: { next: returnNext } } as const)
      : ("/login" as const);
    const signupHref = returnNext
      ? ({ pathname: "/signup", query: { next: returnNext } } as const)
      : ("/signup" as const);

    return (
      <Card
        surface="light"
        padding="md"
        data-invite-accept-auth-required
        className="mx-auto max-w-xl rounded-[12px] border-border text-start shadow-[var(--shadow-card)]"
      >
        <CardHeader className="gap-2">
          <span
            aria-hidden="true"
            className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link"
          >
            <MailCheck className="size-6" />
          </span>
          <CardTitle as="h1" className="masar-heading-md">
            {labels.signInTitle}
          </CardTitle>
          <CardDescription className="masar-body">
            {labels.signInDescription}
          </CardDescription>
        </CardHeader>

        {hasPreservedToken ? (
          <div className="mt-4 space-y-2">
            <Alert variant="info" surface="light" data-invite-saved-notice>
              <AlertDescription>{labels.savedTokenNotice}</AlertDescription>
            </Alert>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-invite-clear-saved
              onClick={handleDismissSavedToken}
              className="text-xs text-foreground-muted"
            >
              {labels.clearSavedToken}
            </Button>
          </div>
        ) : null}

        <CardFooter className="flex-col items-stretch gap-2 pt-5 sm:flex-row sm:items-center">
          <Link
            href={loginHref}
            data-invite-accept-login
            onClick={handlePersistForAuth}
            className={cn(
              buttonVariants({ variant: "primary", size: "md", shape: "pill" }),
              "min-h-12 w-full sm:w-auto",
            )}
          >
            <LogIn aria-hidden="true" className="size-4" />
            <span>{labels.signInAction}</span>
          </Link>
          <Link
            href={signupHref}
            data-invite-accept-signup
            onClick={handlePersistForAuth}
            className={cn(
              buttonVariants({ variant: "outline", size: "md", shape: "pill" }),
              "min-h-12 w-full sm:w-auto",
            )}
          >
            <UserPlus aria-hidden="true" className="size-4" />
            <span>{labels.signUpAction}</span>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  const visibleHint = tokenError ? undefined : labels.tokenHint;
  const tokenA11y = getFieldA11yProps(tokenId, {
    hint: visibleHint,
    error: tokenError,
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmed = token.trim();
    setFormError(null);
    setAlreadyActive(false);

    if (!trimmed) {
      setTokenError(labels.errors.tokenRequired);
      tokenRef.current?.focus();
      return;
    }

    const requestUserId = session?.user?.id ?? null;
    setSubmitting(true);
    try {
      const response = await acceptCorporateInvitation({ token: trimmed });
      if (!isMountedRef.current) return;

      clearInviteToken();
      initialUrlTokenRef.current = "";
      urlTokenStore.set("");
      setEditedToken("");
      setDismissedSavedToken(true);
      await session?.refreshSession();
      if (!isMountedRef.current) return;

      workspace?.setOrganizationId(response.membership.organizationId);
      router.replace("/dashboard");
    } catch (error) {
      if (!isMountedRef.current) return;

      const isUnauthorized =
        error instanceof Error &&
        "statusCode" in error &&
        (error as { statusCode?: number }).statusCode === 401;
      if (isUnauthorized) {
        handleUnauthorized(requestUserId);
        return;
      }

      const mapped = mapAcceptInviteApiError(error, labels.errors);
      if (mapped.isAlreadyActive) {
        clearInviteToken();
        initialUrlTokenRef.current = "";
        urlTokenStore.set("");
        setDismissedSavedToken(true);
      }
      if (mapped.fieldError) {
        setTokenError(mapped.fieldError);
        tokenRef.current?.focus();
      }
      if (mapped.formError) {
        setFormError(mapped.formError);
      }
      setAlreadyActive(mapped.isAlreadyActive);
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  const showSavedTokenBanner =
    editedToken === null &&
    !hydratedUrlToken &&
    isValidInviteToken(activeSavedToken);

  return (
    <Card
      surface="light"
      padding="md"
      data-invite-accept-card
      className="mx-auto max-w-xl rounded-[12px] border-border text-start shadow-[var(--shadow-card)]"
    >
      <CardHeader className="gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link"
        >
          <MailCheck className="size-6" />
        </span>
        <CardTitle as="h1" className="masar-heading-md">
          {labels.title}
        </CardTitle>
        <CardDescription className="masar-body">
          {labels.description}
        </CardDescription>
      </CardHeader>

      <p className="mt-4 rounded-[10px] border border-border/70 bg-surface-field/70 p-3 text-xs leading-relaxed text-foreground-muted">
        {fillTemplate(labels.signedInNote, { email: authenticatedUser.email })}
      </p>

      {showSavedTokenBanner ? (
        <div className="mt-4 space-y-2">
          <Alert variant="info" surface="light" data-invite-saved-notice>
            <AlertDescription>{labels.savedTokenNotice}</AlertDescription>
          </Alert>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-invite-clear-saved
            onClick={handleDismissSavedToken}
            className="text-xs text-foreground-muted"
          >
            {labels.clearSavedToken}
          </Button>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-5 space-y-4"
      >
        {formError ? (
          <Alert
            variant={alreadyActive ? "info" : "danger"}
            surface="light"
            data-invite-accept-error
          >
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        <FormField
          id={tokenId}
          label={labels.tokenLabel}
          hint={visibleHint}
          error={tokenError}
          required
          surface="light"
        >
          <Input
            ref={tokenRef}
            {...tokenA11y}
            data-invite-token-input
            type="text"
            dir={token ? "ltr" : undefined}
            required
            disabled={submitting}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={token}
            error={Boolean(tokenError)}
            onChange={(event) => {
              const nextValue = event.target.value;
              setEditedToken(nextValue);
              if (nextValue.trim() === "") {
                clearInviteToken();
                setDismissedSavedToken(true);
              }
              if (tokenError) setTokenError(undefined);
            }}
            placeholder={labels.tokenPlaceholder}
            surface="light"
            shape="pill"
            className={cn(
              "h-12 min-h-12 px-4 py-2 text-sm sm:text-base",
              token ? "font-mono" : undefined,
            )}
          />
        </FormField>

        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            type="submit"
            variant="primary"
            size="md"
            shape="pill"
            data-invite-accept-submit
            disabled={submitting}
            className="min-h-12 w-full sm:w-auto"
          >
            <Building2 aria-hidden="true" className="size-4" />
            <span>{submitting ? labels.submitting : labels.submit}</span>
          </Button>

          {alreadyActive ? (
            <Link
              href="/dashboard"
              data-invite-accept-dashboard-link
              className={cn(
                buttonVariants({
                  variant: "outline",
                  size: "md",
                  shape: "pill",
                }),
                "min-h-12 w-full sm:w-auto",
              )}
            >
              <span>{labels.goToDashboard}</span>
            </Link>
          ) : (
            <Link
              href="/account"
              className={cn(
                buttonVariants({
                  variant: "outline",
                  size: "md",
                  shape: "pill",
                }),
                "min-h-12 w-full sm:w-auto",
              )}
            >
              <UserRound aria-hidden="true" className="size-4" />
              <span>{labels.backToAccount}</span>
            </Link>
          )}
        </div>
      </form>
    </Card>
  );
}
