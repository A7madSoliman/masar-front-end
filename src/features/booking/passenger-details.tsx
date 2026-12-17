import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AppMessages } from "@/lib/i18n/messages";
type Labels = AppMessages["deferred"]["booking"]["journey"];
import { Checkbox } from "@/components/ui/checkbox";
import { issues, type Details } from "./identity";
export function PassengerDetails({
  labels: l,
  details: d,
  update,
  back,
}: {
  labels: Labels;
  details: Details;
  update: (details: Details) => void;
  back: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const errors = issues(d);
  function change(patch: Partial<Details>) {
    setChecked(false);
    update({ ...d, ...patch });
  }
  function field(
    key: keyof typeof errors,
    type = "text",
    autoComplete = "off",
  ) {
    const issue = errors[key];
    const error = checked && issue ? l[issue] : undefined;
    const required = key !== "flight";
    return (
      <FormField
        id={key}
        label={l[key]}
        required={required}
        error={error}
        className="min-w-0"
      >
        <Input
          {...getFieldA11yProps(key, { error })}
          required={required}
          type={type}
          dir={type === "text" ? "auto" : "ltr"}
          autoComplete={autoComplete}
          error={!!error}
          surface="dark"
          value={d[key]}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      </FormField>
    );
  }
  return (
    <form
      method="dialog"
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        const invalid = Object.entries(errors).find(([, error]) => error);
        if (invalid)
          e.currentTarget
            .querySelector<HTMLInputElement>("#" + invalid[0])
            ?.focus();
      }}
    >
      <p className="text-sm text-foreground-muted">{l.demo}</p>
      <div className="flex flex-wrap gap-2">
        {(["self", "other"] as const).map((key) => (
          <Button
            key={key}
            type="button"
            variant={d.other === (key === "other") ? "primary" : "outline"}
            aria-pressed={d.other === (key === "other")}
            onClick={() => change({ other: key === "other" })}
          >
            {l[key]}
          </Button>
        ))}
      </div>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-semibold">{l.contact}</legend>
        {field("name", "text", "section-contact name")}
        {field("phone", "tel", "section-contact tel")}
        {field("email", "email", "section-contact email")}
      </fieldset>
      {d.other && (
        <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-semibold">{l.details}</legend>
          {field("passengerName", "text", "section-passenger name")}
          {field("passengerPhone", "tel", "section-passenger tel")}
        </fieldset>
      )}
      <Checkbox
        id="airport"
        label={l.airport}
        checked={d.airport}
        onChange={(e) => change({ airport: e.target.checked })}
      />
      {d.airport && field("flight")}
      <div className="flex flex-wrap justify-between gap-3">
        <Button variant="outline" type="button" onClick={back}>
          {l.back}
        </Button>
        <Button type="submit">{l.check}</Button>
      </div>
      <p role="status">
        {checked && !Object.values(errors).some(Boolean) ? l.done : ""}
      </p>
    </form>
  );
}
