"use client";

import { ChevronDown } from "lucide-react";
import { Input, type InputProps } from "@/components/ui/input";
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  SUPPORTED_PHONE_COUNTRIES,
  type PhoneCountryRule,
} from "@/lib/validation/phone";
import { cn } from "@/lib/utils";

export interface PhoneInputProps extends Omit<InputProps, "type"> {
  countryCode?: string;
  defaultCountryCode?: string;
  onCountryCodeChange?: (countryCode: string) => void;
  countryLabel: string;
  countrySelectId?: string;
  countries?: readonly PhoneCountryRule[];
  locked?: boolean;
}

/**
 * Unified RTL-aware phone input with an integrated country calling-code selector.
 * Supports light and dark surfaces, pill and rounded shapes, locked/read-only
 * account contact styling, and dynamically preserves any unlisted saved dial
 * code so existing records are never lost.
 */
export function PhoneInput({
  countryCode,
  defaultCountryCode = DEFAULT_PHONE_COUNTRY_CODE,
  onCountryCodeChange,
  countryLabel,
  countrySelectId,
  countries = SUPPORTED_PHONE_COUNTRIES,
  surface = "light",
  shape = "pill",
  className,
  disabled,
  readOnly,
  locked = false,
  id,
  ...props
}: PhoneInputProps) {
  const activeCode = countryCode ?? defaultCountryCode;
  const hasActiveCode = countries.some((item) => item.code === activeCode);
  const selectId = countrySelectId ?? (id ? `${id}-country` : undefined);
  const isDark = surface === "dark";
  const isLocked = Boolean(readOnly || locked);
  const selectDisabled = Boolean(disabled || isLocked);
  const optionClassName = isDark
    ? "bg-[#14171C] text-[#F5F5F7]"
    : "bg-white text-[#111315]";

  return (
    <div className="relative w-full">
      <Input
        {...props}
        id={id}
        type="tel"
        inputMode="tel"
        dir="ltr"
        disabled={disabled}
        readOnly={isLocked || undefined}
        aria-readonly={isLocked ? "true" : props["aria-readonly"]}
        data-locked={isLocked ? "true" : undefined}
        surface={surface}
        shape={shape}
        className={cn(
          isLocked &&
            (isDark
              ? "cursor-not-allowed border-border bg-surface-subtle/80 text-foreground-muted hover:border-border focus:border-border"
              : "cursor-not-allowed border-border bg-surface-field/70 text-foreground-muted hover:border-border focus:border-border"),
          className,
          "pl-[88px] pr-3.5 text-left rtl:pl-3.5 rtl:pr-[88px] rtl:text-right",
        )}
      />
      <div className="pointer-events-none absolute start-3 top-1/2 flex -translate-y-1/2 items-center">
        <span dir="ltr" className="relative flex items-center">
          <select
            id={selectId}
            dir="ltr"
            aria-label={countryLabel}
            autoComplete="tel-country-code"
            disabled={selectDisabled}
            data-locked={isLocked ? "true" : undefined}
            {...(countryCode !== undefined
              ? { value: countryCode }
              : { defaultValue: defaultCountryCode })}
            onChange={(event) => {
              if (selectDisabled) return;
              onCountryCodeChange?.(event.target.value);
            }}
            className={cn(
              "pointer-events-auto h-8 cursor-pointer appearance-none rounded-full bg-transparent ps-1.5 pe-5 text-sm leading-[22px] font-medium tabular-nums",
              isDark
                ? "[color-scheme:dark] text-foreground"
                : "[color-scheme:light] text-[#101010]",
              selectDisabled &&
                "cursor-not-allowed text-foreground-muted opacity-70",
            )}
          >
            {!hasActiveCode && activeCode ? (
              <option value={activeCode} className={optionClassName}>
                {activeCode}
              </option>
            ) : null}
            {countries.map((country) => (
              <option
                key={country.code}
                value={country.code}
                className={optionClassName}
              >
                {country.code}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute end-0.5 size-4",
              isDark ? "text-foreground-muted" : "text-[#101010]",
              selectDisabled && "opacity-50",
            )}
          />
        </span>
      </div>
    </div>
  );
}
