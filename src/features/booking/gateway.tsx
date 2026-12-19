import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
type Labels = AppMessages["deferred"]["booking"]["journey"];
import { simulateAccess, validEmail, checkCode, type Access } from "./identity";

type Operation = "google" | "login" | "register";

type Props = {
  labels: Labels;
  back: () => void;
  onAccess: (access: Access) => void;
};
export function Gateway({ labels: l, back, onAccess }: Props) {
  const [register, setRegister] = useState(false);
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<"badEmail" | "badPassword" | "failed">();
  const [verificationEmail, setVerificationEmail] = useState<string>();
  const [busy, setBusy] = useState(false);
  const password = useRef<HTMLInputElement>(null);
  const username = useRef<HTMLInputElement>(null);
  const returning = useRef(false);
  useEffect(() => {
    if (error === "failed" || returning.current) username.current?.focus();
    returning.current = false;
  }, [error, verificationEmail]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function authenticate(operation: Operation) {
    if (busy) return;
    const address = operation === "google" ? "demo@example.com" : email.trim();
    setError(undefined);
    setBusy(true);
    const ok = await simulateAccess(address);
    if (!active.current) return;
    setBusy(false);
    if (!ok) {
      setError("failed");
      return;
    }
    if (operation === "register") {
      setVerificationEmail(address);
      return;
    }
    onAccess({ kind: "customer", email: address });
  }
  const emailError = error === "badEmail" ? l.badEmail : undefined;
  const passError = error === "badPassword" ? l.badPassword : undefined;
  return (
    <div className="space-y-5">
      <p className="rounded-[var(--radius-sm)] border border-border bg-surface-elevated px-4 py-3 text-sm text-foreground-muted">
        {l.demo}
      </p>
      {verificationEmail ? (
        <Verification
          labels={l}
          back={() => {
            returning.current = true;
            setShow(false);
            setVerificationEmail(undefined);
          }}
          onAccess={onAccess}
          email={verificationEmail}
        />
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
              if ((password.current?.value.trim().length ?? 0) < 8) {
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
                <Input
                  surface="dark"
                  key={String(register)}
                  ref={password}
                  {...getFieldA11yProps("password", {
                    error: passError,
                    hint: l.badPassword,
                  })}
                  required
                  minLength={8}
                  type={show ? "text" : "password"}
                  autoComplete={register ? "new-password" : "current-password"}
                  onChange={() => setError(undefined)}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-controls="password"
                  onClick={() => setShow(!show)}
                >
                  {show ? l.hide : l.show}
                </Button>
              </div>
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
                  setShow(false);
                  setError(undefined);
                  username.current?.focus();
                }}
              >
                {register ? l.login : l.register}
              </Button>
              {!register && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void authenticate("google")}
                >
                  {l.google}
                </Button>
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
            <p role="status" className="mt-3 text-sm text-foreground-muted">
              {busy ? l.busy : ""}
            </p>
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

function Verification({
  labels: l,
  back,
  onAccess,
  email,
}: Props & { email: string }) {
  const [deadline, setDeadline] = useState(() => Date.now() + 60000);
  const [seconds, setSeconds] = useState(60);
  const [invalid, setInvalid] = useState(false);
  const [resent, setResent] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [deadline]);
  const error = !seconds ? l.expired : invalid ? l.invalidCode : undefined;
  const resendLabel =
    seconds > 0 ? l.resendIn.replace("{seconds}", String(seconds)) : l.resend;
  return (
    <form
      method="dialog"
      noValidate
      className="mx-auto max-w-md space-y-4 rounded-[var(--radius-md)] border border-border-gold bg-surface-elevated p-5 text-center shadow-[var(--shadow-gold-glow)] sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const result = checkCode(input.current?.value ?? "", deadline);
        if (!result) {
          onAccess({ kind: "customer", email });
          return;
        }
        if (result === "expired") setSeconds(0);
        else setInvalid(true);
        input.current?.select();
      }}
    >
      <h3 className="masar-heading-sm text-foreground-strong">
        {l.verificationTitle}
      </h3>
      <FormField
        id="otp"
        label={l.code}
        required
        error={error}
        hint={l.testCode + " " + seconds}
      >
        <Input
          surface="dark"
          ref={input}
          {...getFieldA11yProps("otp", { error, hint: true })}
          required
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          className="text-center tracking-[0.45em]"
          onChange={() => {
            setInvalid(false);
            setResent(false);
          }}
        />
      </FormField>
      <p role="status" className="min-h-5 text-sm">
        {resent && seconds > 0 ? l.resent : ""}
      </p>
      <Button type="submit" className="w-full" disabled={!seconds}>
        {l.verify}
      </Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="outline" onClick={back}>
          {l.back}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={seconds > 0}
          onClick={() => {
            if (seconds > 0) return;
            if (input.current) input.current.value = "";
            setInvalid(false);
            setResent(true);
            setSeconds(60);
            setDeadline(Date.now() + 60000);
          }}
        >
          {resendLabel}
        </Button>
      </div>
    </form>
  );
}
