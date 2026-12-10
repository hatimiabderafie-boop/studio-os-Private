import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export type Tone = "neutral" | "blue" | "ok" | "warn" | "bad" | "vio";

const tones: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-600",
  blue: "bg-acc-soft text-blue-700",
  ok: "bg-ok-soft text-green-700",
  warn: "bg-warn-soft text-amber-700",
  bad: "bg-bad-soft text-red-700",
  vio: "bg-vio-soft text-violet-700",
};

export function Chip({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
