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
    <div className="mx-auto max-w-lg space-y-5">
      <p className="text-sm text-foreground-muted">{l.demo}</p>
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
        <form
          method="dialog"
          noValidate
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
            <legend className="mb-3 font-semibold">
              {register ? l.register : l.login}
            </legend>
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
            <Button
              type="button"
              variant="outline"
              aria-controls="password"
              onClick={() => setShow(!show)}
            >
              {show ? l.hide : l.show}
            </Button>
            {error === "failed" && <p role="alert">{l.failed}</p>}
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
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={back}
              >
                {l.back}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => onAccess({ kind: "guest" })}
              >
                {l.guest}
              </Button>
            </div>
          </fieldset>
          <p role="status">{busy ? l.busy : ""}</p>
        </form>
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
  return (
    <form
      method="dialog"
      noValidate
      className="space-y-4 rounded-xl border border-border-gold p-5 text-center"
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
      <h3 className="text-xl font-semibold">{l.verify}</h3>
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
      <p role="status">{resent && seconds > 0 ? l.resent : ""}</p>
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
          onClick={() => {
            if (input.current) input.current.value = "";
            setInvalid(false);
            setResent(true);
            setSeconds(60);
            setDeadline(Date.now() + 60000);
          }}
        >
          {l.resend}
        </Button>
      </div>
    </form>
  );
}
