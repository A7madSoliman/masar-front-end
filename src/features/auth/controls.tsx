"use client";
import { useState } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AuthLabels } from "./simulation";

type FieldProps = InputProps & { labels: AuthLabels };
type PasswordInputProps = InputProps & {
  labels: Pick<AuthLabels, "show" | "hide">;
};

export function PasswordInput({
  labels,
  surface = "light",
  disabled,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? Eye : EyeOff;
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
          className="-me-1 grid size-8 cursor-pointer place-items-center rounded-full sm:size-9"
          onClick={() => setVisible(!visible)}
        >
          <Icon className="size-[18px] sm:size-6" aria-hidden />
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
    <div className="relative w-full">
      <Input
        shape="pill"
        {...props}
        type="tel"
        dir="ltr"
        surface={surface}
        className={cn(
          className,
          surface === "dark"
            ? "ps-24"
            : "pl-[74px] pr-3.5 text-left rtl:pl-3.5 rtl:pr-[74px] rtl:text-right",
        )}
      />
      <div
        className={cn(
          "pointer-events-none absolute top-1/2 flex -translate-y-1/2 items-center",
          surface === "dark" ? "left-3" : "start-3.5",
        )}
      >
        <span dir="ltr" className="relative flex items-center">
          <select
            id={props.id ? props.id + "-country" : undefined}
            dir="ltr"
            aria-label={labels.country}
            defaultValue="+20"
            disabled={props.disabled}
            className={cn(
              "pointer-events-auto h-8 cursor-pointer appearance-none rounded-full bg-transparent pe-5 ps-1 text-sm leading-[22px] outline-none",
              surface === "dark" ? "text-foreground" : "text-[#101010]",
            )}
          >
            <option>+20</option>
            <option>+33</option>
          </select>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute end-0 size-4",
              surface === "dark" ? "text-foreground" : "text-[#101010]",
            )}
          />
        </span>
      </div>
    </div>
  );
}

export function GoogleAuthButton({
  labels,
  surface = "light",
  busy,
  onClick,
  className,
}: {
  labels: AuthLabels;
  surface?: "light" | "dark";
  busy: boolean;
  onClick: () => void;
  className?: string;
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
          ? "border-[#d5d8de] bg-white text-[#191c1d] hover:border-[#d5d8de] hover:bg-[#f4f6fa]"
          : "border-border-gold bg-surface-elevated text-foreground-strong hover:bg-surface-subtle",
        className,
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
