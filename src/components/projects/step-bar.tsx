import { STEPS, stepState, type Project } from "@/lib/domain";
import { cn } from "@/lib/utils";

/** Mini barre des 4 étapes (liste des projets). */
export function StepBar({ project }: { project: Pick<Project, "brief_ok" | "path_ok" | "final_path"> }) {
  const { done, current } = stepState(project);
  return (
    <div className="grid grid-cols-4 gap-1" aria-label="Avancement">
      {STEPS.map((s) => (
        <span
          key={s.key}
          title={s.label}
          className={cn("h-1 rounded-full", done[s.key] ? "bg-ok" : s.key === current ? "bg-fg/70" : "bg-line")}
        />
      ))}
    </div>
  );
}
