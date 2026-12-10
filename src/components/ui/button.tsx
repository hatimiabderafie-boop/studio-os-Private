import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

const variants: Record<Variant, string> = {
  // Seul bouton en couleur : l'action principale.
  primary: "bg-acc text-white border-acc hover:bg-acc-hover hover:border-acc-hover",
  secondary: "bg-surface text-fg border-line hover:bg-raised hover:border-line-strong",
  ghost: "bg-transparent text-mute border-transparent hover:bg-raised hover:text-fg",
  danger: "bg-transparent text-bad border-bad/30 hover:bg-bad/10",
};

const sizes: Record<Size, string> = {
  md: "min-h-[38px] px-3.5 text-[13.5px]",
  lg: "min-h-[46px] px-5 text-[14.5px]",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-40",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}
