"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AuthLabels } from "./simulation";

type FieldProps = InputProps & { labels: AuthLabels };

export function PasswordInput({
  labels,
  surface = "light",
  disabled,
  ...props
}: FieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Input
      shape="pill"
      {...props}
      disabled={disabled}
      surface={surface}
      type={visible ? "text" : "password"}
      endAdornment={
        <button
          type="button"
          disabled={disabled}
          aria-controls={props.id}
          aria-label={visible ? labels.hide : labels.show}
          className="-me-2 grid size-11 cursor-pointer place-items-center rounded-full"
          onClick={() => setVisible(!visible)}
        >
          <Icon size={19} aria-hidden />
        </button>
      }
    />
  );
}

export function PhoneInput({
  labels,
  surface = "light",
  className,
  ...props
}: FieldProps) {
  return (
    <div className="relative">
      <Input
        shape="pill"
        {...props}
        type="tel"
        dir="ltr"
        surface={surface}
        className={cn("ps-24", className)}
      />
      <select
        id={props.id ? props.id + "-country" : undefined}
        dir="ltr"
        aria-label={labels.country}
        defaultValue="+20"
        disabled={props.disabled}
        className={cn(
          "absolute top-1/2 left-3 min-h-11 w-[4.5rem] -translate-y-1/2 rounded-full px-1 text-base",
          surface === "dark"
            ? "bg-surface-elevated text-foreground"
            : "bg-surface-field text-[#191c1d]",
        )}
      >
        <option>+20</option>
        <option>+33</option>
      </select>
    </div>
  );
}

export function GoogleAuthButton({
  labels,
  surface = "light",
  busy,
  onClick,
}: {
  labels: AuthLabels;
  surface?: "light" | "dark";
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      size="lg"
      disabled={busy}
      onClick={onClick}
      className={cn(
        "w-full whitespace-normal",
        surface === "light"
          ? "border-[#d5d8de] bg-white text-[#191c1d] hover:bg-surface-field"
          : "border-border-gold bg-surface-elevated text-foreground-strong hover:bg-surface-subtle",
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 18 18" className="size-5 shrink-0">
        <path
          fill="#4285F4"
          d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.715v2.258h2.909c1.702-1.567 2.683-3.875 2.683-6.613Z"
        />
        <path
          fill="#34A853"
          d="M9 18c2.43 0 4.467-.806 5.957-2.182l-2.909-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.583-5.036-3.711H.957v2.332A9 9 0 0 0 9 18Z"
        />
        <path
          fill="#FBBC05"
          d="M3.964 10.708A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.708V4.96H.957A9 9 0 0 0 0 9c0 1.453.348 2.828.957 4.04Z"
        />
        <path
          fill="#EA4335"
          d="M9 3.58c1.321 0 2.508.455 3.44 1.346l2.582-2.581C13.463.89 11.426 0 9 0A9 9 0 0 0 .957 4.96l3.007 2.332C4.672 5.163 6.656 3.58 9 3.58Z"
        />
      </svg>
      {labels.google}
    </Button>
  );
}
