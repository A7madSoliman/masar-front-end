import { cva } from "class-variance-authority";

export const fieldControlVariants = cva(
  [
    "w-full border text-base leading-normal",
    "transition-[border-color,background-color,box-shadow]",
    "duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
    "disabled:cursor-not-allowed disabled:opacity-55",
  ],
  {
    variants: {
      surface: {
        light: [
          "[color-scheme:light] bg-surface-field text-[#191c1d] placeholder:text-[#5b5f62]",
          "[&_option]:bg-white [&_option]:text-[#111315]",
          "border-border-strong hover:border-[#81603c] focus:border-[#81603c]",
          "disabled:bg-[#e5e7eb] disabled:border-[#9ca3af]",
        ],
        dark: [
          "[color-scheme:dark] bg-surface-elevated text-[#fdfdfd] placeholder:text-[#9ea3a1]",
          "[&_option]:bg-[#14171C] [&_option]:text-[#F5F5F7]",
          "border-border-strong hover:border-brand-primary/65 focus:border-brand-primary",
          "disabled:bg-surface-subtle disabled:border-border",
        ],
      },
      shape: {
        rounded: "rounded-[var(--radius-xs)]",
        pill: "rounded-[var(--radius-pill)]",
      },
      error: {
        true: "",
        false: "",
      },
    },
    compoundVariants: [
      {
        surface: "light",
        error: true,
        className: "border-danger-fg focus:border-danger-fg",
      },
      {
        surface: "dark",
        error: true,
        className: "border-danger-dark-fg focus:border-danger-dark-fg",
      },
    ],
    defaultVariants: {
      surface: "light",
      shape: "rounded",
      error: false,
    },
  },
);
