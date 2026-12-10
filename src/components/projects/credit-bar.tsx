import { fmtCredits } from "@/lib/domain";
import { cn } from "@/lib/utils";

/** Crédits dépensés / plafond. Orange à 80 %, rouge au plafond. */
export function CreditBar({ depense, plafond, compact }: { depense: number; plafond: number; compact?: boolean }) {
  const ratio = plafond > 0 ? depense / plafond : 1;
  const tone = ratio >= 1 ? "bg-bad" : ratio >= 0.8 ? "bg-warn" : "bg-fg/80";
  return (
    <div className={cn("grid gap-1.5", compact ? "w-full" : "w-full min-w-[200px] md:w-[240px]")}>
      <div className="flex justify-between text-[12px] text-mute tabular-nums">
        <span>Crédits</span>
        <span>
          <b className="font-medium text-fg">{fmtCredits(depense)}</b> / {fmtCredits(plafond)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </div>
    </div>
  );
}
