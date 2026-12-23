import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
import {
  GoogleAuthButton,
  PasswordInput,
  OtpVerificationPanel,
  simulateAccess,
  validEmail,
  validPassword,
  type AuthLabels,
  type Customer,
} from "@/features/auth";
import type { Access } from "../model/identity";

type Labels = AppMessages["deferred"]["booking"]["journey"];

type Operation = "google" | "login" | "register";

type Props = {
  authLabels: AuthLabels;
  labels: Labels;
  back: () => void;
  onAccess: (access: Access) => void;
};
export function Gateway({ authLabels, labels: l, back, onAccess }: Props) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<"badEmail" | "badPassword" | "failed">();
  const [pendingCustomer, setPendingCustomer] = useState<Customer>();
  const [busy, setBusy] = useState(false);
  const password = useRef<HTMLInputElement>(null);
  const username = useRef<HTMLInputElement>(null);
  const returning = useRef(false);
  useEffect(() => {
    if (error === "failed" || returning.current) username.current?.focus();
    returning.current = false;
  }, [error, pendingCustomer]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function authenticate(operation: Operation) {
    if (busy) return;
    setError(undefined);
    setBusy(true);
    const customer = await simulateAccess(
      operation,
      operation === "google" ? undefined : email.trim(),
    );
    if (!active.current) return;
    setBusy(false);
    if (!customer) {
      setError("failed");
      return;
    }
    if (operation === "register") {
      setPendingCustomer(customer);
      return;
    }
    onAccess(customer);
  }
  const emailError = error === "badEmail" ? l.badEmail : undefined;
  const passError = error === "badPassword" ? l.badPassword : undefined;
  return (
    <div className="space-y-5">
      <p className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-3 text-sm text-foreground-muted">
        {l.demo}
      </p>
      {pendingCustomer ? (
        <div className="space-y-4 text-center">
          <OtpVerificationPanel
            labels={authLabels}
            surface="dark"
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
              if (!validEmail(email)) {
                setError("badEmail");
                username.current?.focus();
                return;
              }
              if (!validPassword(password.current?.value ?? "")) {
                setError("badPassword");
                password.current?.focus();
                return;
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
                hint={l.badPassword}
              >
                <PasswordInput
                  labels={authLabels}
                  surface="dark"
                  key={String(register)}
                  ref={password}
                  {...getFieldA11yProps("password", {
                    error: passError,
                    hint: l.badPassword,
                  })}
                  required
                  minLength={8}
                  autoComplete={register ? "new-password" : "current-password"}
                  onChange={() => setError(undefined)}
                />
              </FormField>

              {error === "failed" && (
                <p role="alert" className="text-sm text-danger-dark-fg">
                  {l.failed}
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
                <GoogleAuthButton
                  surface="dark"
                  labels={authLabels}
                  busy={busy}
                  onClick={() => void authenticate("google")}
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
