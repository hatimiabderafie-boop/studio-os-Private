import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { STEPS, type StepKey } from "@/lib/domain";
import { cn } from "@/lib/utils";

export function Stepper({
  projectId,
  selected,
  done,
  open,
}: {
  projectId: string;
  selected: StepKey;
  done: Record<StepKey, boolean>;
  open: Record<StepKey, boolean>;
}) {
  return (
    <nav aria-label="Étapes" className="grid grid-cols-4 gap-1.5 md:gap-2">
      {STEPS.map((s) => {
        const isSel = s.key === selected;
        const body = (
          <>
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border text-[12.5px] font-semibold",
                done[s.key]
                  ? "border-ok/40 bg-ok/15 text-ok"
                  : isSel
                    ? "border-fg bg-fg text-bg"
                    : "border-line text-mute",
              )}
            >
              {done[s.key] ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : open[s.key] ? s.n : <Lock className="size-3" aria-hidden />}
            </span>
            <span className="grid min-w-0 text-left">
              <span className={cn("truncate text-[12.5px] font-medium md:text-[13.5px]", isSel ? "text-fg" : "text-mute")}>
                {s.label}
              </span>
              <span className="hidden truncate text-[12px] text-faint md:block">{s.hint}</span>
            </span>
          </>
        );
        const cls = cn(
          "flex min-h-[52px] flex-col items-center gap-1.5 rounded-lg border px-2 py-2 md:flex-row md:gap-3 md:px-3",
          isSel ? "border-line-strong bg-raised" : "border-line bg-surface",
          open[s.key] ? "hover:border-line-strong" : "opacity-55",
        );
        return open[s.key] ? (
          <Link key={s.key} href={`/projets/${projectId}?etape=${s.key}`} aria-current={isSel ? "step" : undefined} className={cls}>
            {body}
          </Link>
        ) : (
          <div key={s.key} className={cls} aria-disabled title="Termine l'étape précédente">
            {body}
          </div>
        );
      })}
    </nav>
  );
}
