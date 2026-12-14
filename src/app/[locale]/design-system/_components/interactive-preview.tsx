"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

/**
 * Development-only interactive harness for verifying loading, validation and focus states.
 */
export function InteractivePreview() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const emailError =
    submitted && !email.includes("@")
      ? "Enter a valid email address."
      : undefined;
  const termsError = submitted && !accepted;
  const emailA11y = getFieldA11yProps("specimen-interactive-email", {
    hint: "Used to verify live aria-invalid and aria-describedby bindings.",
    error: emailError,
  });

  function handleToggleLoading() {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 900);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          loading={loading}
          loadingLabel="Processing request..."
          onClick={handleToggleLoading}
        >
          Trigger loading state
        </Button>
        <Button variant="outline" onClick={() => setSubmitted((prev) => !prev)}>
          {submitted ? "Reset validation" : "Simulate validation"}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="specimen-interactive-email"
          label="Executive email"
          hint="Used to verify live aria-invalid and aria-describedby bindings."
          error={emailError}
          required
          surface="dark"
        >
          <Input
            {...emailA11y}
            type="email"
            required
            surface="dark"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="executive@masar.example"
            startAdornment={<Mail className="size-4" />}
            error={Boolean(emailError)}
          />
        </FormField>

        <div className="flex flex-col justify-end">
          <Checkbox
            id="specimen-interactive-terms"
            label="Acknowledge service terms"
            required
            error={termsError}
            aria-describedby={termsError ? "terms-error" : undefined}
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          {termsError && (
            <p
              id="terms-error"
              role="alert"
              className="text-sm text-danger-dark-fg"
            >
              Acknowledge the service terms to continue.
            </p>
          )}
        </div>
      </div>

      {submitted && !emailError && accepted ? (
        <Alert variant="success" surface="dark">
          <AlertTitle>Interactive state verified</AlertTitle>
          <AlertDescription>
            Validation passed with accessible status announcement.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
