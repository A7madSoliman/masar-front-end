import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface FieldA11yOptions {
  hint?: ReactNode;
  error?: ReactNode;
}

export function getFieldIds(id: string) {
  return {
    hintId: `${id}-hint`,
    errorId: `${id}-error`,
  };
}

/**
 * Builds consistent `id`, `aria-describedby` and `aria-invalid` props for FormField controls.
 */
export function getFieldA11yProps(
  id: string,
  { hint, error }: FieldA11yOptions,
) {
  const { hintId, errorId } = getFieldIds(id);
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ");

  return {
    id,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": error ? (true as const) : undefined,
  };
}

export interface FormFieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  surface?: "dark" | "light";
  className?: string;
  children: ReactNode;
}

/**
 * Wraps a form control with an associated label, pre-control hint and inline error alert.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  surface = "dark",
  className,
  children,
}: FormFieldProps) {
  const { hintId, errorId } = getFieldIds(id);

  return (
    <div
      className={cn(
        "flex flex-col gap-[var(--masar-field-label-gap)] text-start",
        className,
      )}
    >
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {hint ? (
        <p id={hintId} className="masar-caption text-foreground-muted">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className={cn(
            "inline-flex items-center gap-1.5 text-sm font-medium",
            surface === "light" ? "text-danger-fg" : "text-danger-dark-fg",
          )}
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
