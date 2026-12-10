import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export type Tone = "neutral" | "blue" | "ok" | "warn" | "bad" | "vio";

const tones: Record<Tone, string> = {
  neutral: "text-mute border-line",
  blue: "text-info border-info/25 bg-info/10",
  ok: "text-ok border-ok/25 bg-ok/10",
  warn: "text-warn border-warn/25 bg-warn/10",
  bad: "text-bad border-bad/25 bg-bad/10",
  vio: "text-vio border-vio/25 bg-vio/10",
};

const dots: Record<Tone, string> = {
  neutral: "bg-faint",
  blue: "bg-info",
  ok: "bg-ok",
  warn: "bg-warn",
  bad: "bg-bad",
  vio: "bg-vio",
};

export function Chip({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[12px] font-medium",
        tones[tone],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dots[tone])} aria-hidden />
      {children}
    </span>
  );
}
