import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-acc text-white border-acc shadow-[0_2px_8px_rgb(47_91_255/0.25)] hover:bg-acc-dark hover:border-acc-dark",
  secondary: "bg-white text-ink border-line hover:bg-slate-50 hover:border-slate-300",
  ghost: "bg-transparent text-mute border-transparent hover:bg-slate-100 hover:text-ink",
  danger: "bg-white text-bad border-red-200 hover:bg-bad-soft",
};

const sizes: Record<Size, string> = {
  md: "min-h-[42px] px-4 text-sm",
  lg: "min-h-[52px] px-6 text-[15px]",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-[10px] border font-semibold transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none",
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
