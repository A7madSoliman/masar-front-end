import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  googleAuth,
  login,
  resendVerificationOtp,
  signup,
  verifyEmail,
} from "@/lib/api/auth";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  AuthSessionLoading,
  AuthSessionUnavailable,
  GoogleSignInControl,
  PasswordInput,
  OtpVerificationPanel,
  formatFullNameError,
  formatLoginPasswordError,
  formatStrongPasswordError,
  mapAuthError,
  useOptionalAuthSession,
  validEmail,
  type AuthLabels,
  type Customer,
} from "@/features/auth";
import {
  validateFullName,
  validateLoginPassword,
  validateStrongPassword,
} from "@/lib/validation/fields";
import type { Access } from "../model/identity";

type Labels = AppMessages["deferred"]["booking"]["journey"];

type Operation = "google" | "login" | "register";

type Props = {
  authLabels: AuthLabels;
  labels: Labels;
  locale?: string;
  back: () => void;
  onAccess: (access: Access) => void;
};

export function Gateway({
  authLabels,
  labels: l,
  locale = "en",
  back,
  onAccess,
}: Props) {
  const session = useOptionalAuthSession();
  const [register, setRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<
    | { field: "fullName"; message: string }
    | { field: "email"; message: string }
    | { field: "password"; message: string }
    | { field: "form"; message: string }
  >();
  const [pendingCustomer, setPendingCustomer] = useState<Customer>();
  const [busy, setBusy] = useState(false);
  const password = useRef<HTMLInputElement>(null);
  const fullNameInput = useRef<HTMLInputElement>(null);
  const username = useRef<HTMLInputElement>(null);
  const returning = useRef(false);

  // Move focus in the layout phase so it lands in the same commit that
  // re-enables the fieldset and renders the error/returned form.
  useLayoutEffect(() => {
    if (error?.field === "form" || returning.current) username.current?.focus();
    returning.current = false;
  }, [error, pendingCustomer]);

  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  // When a session provider is present, never expose login/guest actions while
  // the Single Identity session is unresolved or already authenticated.
  if (
    session &&
    (session.status === "loading" ||
      session.status === "error" ||
      session.status === "authenticated")
  ) {
    return (
      <div
        data-gateway-session-gate={session.status}
        className="space-y-4 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-4 sm:p-6"
      >
        {session.status === "error" ? (
          <AuthSessionUnavailable
            message={authLabels.sessionUnavailable}
            retryLabel={authLabels.sessionRetry}
            onRetry={() => void session.refreshSession()}
          />
        ) : (
          <AuthSessionLoading message={authLabels.checkingSession} />
        )}
        <div className="flex justify-center">
          <Button type="button" variant="outline" onClick={back}>
            {l.back}
          </Button>
        </div>
      </div>
    );
  }

  async function authenticate(operation: Operation, idToken?: string) {
    if (busy) return;
    setError(undefined);
    if (operation === "google" && !idToken) {
      setError({
        field: "form",
        message: authLabels.errors.googleNotConfigured,
      });
      return;
    }
    setBusy(true);

    try {
      if (operation === "google" && idToken) {
        const res = await googleAuth({ idToken });
        if (!active.current) return;
        session?.setAuthenticatedUser(res.user);
        setBusy(false);
        onAccess({
          kind: "customer",
          email: res.user.email,
          fullName: res.user.fullName,
          phone: res.user.phone,
        });
        return;
      }
      const rawPassword = password.current?.value ?? "";
      if (operation === "register") {
        const res = await signup({
          fullName: fullName.trim(),
          email: email.trim(),
          password: rawPassword,
        });
        if (!active.current) return;
        session?.setAuthenticatedUser(res.user);
        setBusy(false);
        const customerAccess: Customer = {
          kind: "customer",
          email: res.user.email,
          fullName: res.user.fullName,
          phone: res.user.phone,
        };
        if (res.user.emailVerified) {
          onAccess(customerAccess);
          return;
        }
        setPendingCustomer(customerAccess);
        return;
      }

      const res = await login({
        email: email.trim(),
        password: rawPassword,
      });
      if (!active.current) return;
      session?.setAuthenticatedUser(res.user);
      setBusy(false);
      onAccess({
        kind: "customer",
        email: res.user.email,
        fullName: res.user.fullName,
        phone: res.user.phone,
      });
    } catch (err) {
      if (!active.current) return;
      setBusy(false);
      setError({ field: "form", message: mapAuthError(err, authLabels) });
    }
  }

  const fullNameError = error?.field === "fullName" ? error.message : undefined;
  const emailError = error?.field === "email" ? error.message : undefined;
  const passError = error?.field === "password" ? error.message : undefined;
  const passwordHint = passError
    ? undefined
    : register
      ? authLabels.weakPassword
      : l.badPassword;

  return (
    <div className="space-y-5">
      {pendingCustomer ? (
        <div className="space-y-4 text-center">
          <OtpVerificationPanel
            labels={authLabels}
            surface="dark"
            onVerifyCode={async (code) => {
              const res = await verifyEmail({ code });
              session?.setAuthenticatedUser(res.user);
              setPendingCustomer({
                kind: "customer",
                email: res.user.email,
                fullName: res.user.fullName,
                phone: res.user.phone,
              });
            }}
            onResendCode={async () => {
              await resendVerificationOtp();
            }}
            onVerified={() => onAccess(pendingCustomer)}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              returning.current = true;
              setPendingCustomer(undefined);
            }}
          >
            {l.back}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            method="dialog"
            noValidate
            className="rounded-[var(--radius-md)] border border-border bg-surface-elevated p-4 sm:p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              if (register) {
                const nameIssue = validateFullName(fullName, {
                  required: true,
                });
                if (nameIssue) {
                  setError({
                    field: "fullName",
                    message: formatFullNameError(nameIssue, authLabels),
                  });
                  fullNameInput.current?.focus();
                  return;
                }
              }
              if (!validEmail(email)) {
                setError({ field: "email", message: l.badEmail });
                username.current?.focus();
                return;
              }
              const rawPassword = password.current?.value ?? "";
              if (register) {
                const strongIssue = validateStrongPassword(rawPassword);
                if (strongIssue) {
                  setError({
                    field: "password",
                    message: formatStrongPasswordError(strongIssue, authLabels),
                  });
                  password.current?.focus();
                  return;
                }
              } else {
                const loginIssue = validateLoginPassword(rawPassword);
                if (loginIssue) {
                  setError({
                    field: "password",
                    message: formatLoginPasswordError(loginIssue, authLabels),
                  });
                  password.current?.focus();
                  return;
                }
              }
              void authenticate(register ? "register" : "login");
            }}
          >
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <legend className="sr-only">
                {register ? l.register : l.login}
              </legend>
              <div className="space-y-1">
                <p className="masar-caption font-medium text-brand-primary">
                  {l.signInSection}
                </p>
                <h3 className="masar-heading-sm text-foreground-strong">
                  {register ? l.register : l.login}
                </h3>
              </div>
              {register && (
                <FormField
                  id="fullName"
                  required
                  label={authLabels.fullName}
                  error={fullNameError}
                >
                  <Input
                    surface="dark"
                    ref={fullNameInput}
                    {...getFieldA11yProps("fullName", { error: fullNameError })}
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setError(undefined);
                    }}
                  />
                </FormField>
              )}
              <FormField
                id="username"
                required
                label={l.email}
                error={emailError}
              >
                <Input
                  surface="dark"
                  ref={username}
                  {...getFieldA11yProps("username", { error: emailError })}
                  type="email"
                  dir="ltr"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(undefined);
                  }}
                />
              </FormField>
              <FormField
                id="password"
                required
                label={l.password}
                error={passError}
                hint={passwordHint}
              >
                <PasswordInput
                  labels={authLabels}
                  surface="dark"
                  key={String(register)}
                  ref={password}
                  {...getFieldA11yProps("password", {
                    error: passError,
                    hint: passwordHint,
                  })}
                  required
                  minLength={8}
                  autoComplete={register ? "new-password" : "current-password"}
                  onChange={() => {
                    setError(undefined);
                  }}
                />
              </FormField>

              {error?.field === "form" && (
                <p role="alert" className="text-sm text-danger-dark-fg">
                  {error.message || l.failed}
                </p>
              )}
              <Button type="submit" className="w-full">
                {register ? l.register : l.login}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={() => {
                  setRegister(!register);
                  setError(undefined);
                  username.current?.focus();
                }}
              >
                {register ? l.login : l.register}
              </Button>
              {!register && (
                <GoogleSignInControl
                  surface="dark"
                  labels={authLabels}
                  locale={locale}
                  busy={busy}
                  onCredential={(idToken) => authenticate("google", idToken)}
                  onError={(message) => setError({ field: "form", message })}
                />
              )}
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={busy}
                onClick={back}
              >
                {l.back}
              </Button>
            </fieldset>
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="mt-3 text-sm text-foreground-muted"
            >
              {busy ? l.busy : ""}
            </div>
          </form>

          <div className="space-y-3 rounded-[var(--radius-md)] border border-border-gold bg-surface p-4 sm:p-5">
            <div className="space-y-1">
              <h3 className="masar-heading-sm text-foreground-strong">
                {l.guestSection}
              </h3>
              <p className="text-sm text-foreground-muted">
                {l.guestSectionBody}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => onAccess({ kind: "guest" })}
            >
              {l.guest}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
