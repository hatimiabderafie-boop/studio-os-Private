import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/storage";
import { checkBudget, estimateImages, projectBudget } from "@/lib/spend";
import type { Project } from "@/lib/domain";
import type { ShotRow } from "@/lib/data";
import { Section } from "@/components/ui/section";
import { ImagesAction } from "./images-action";
import { ShotCard } from "./shot-card";

export async function ImagesStep({ project, shots }: { project: Project; shots: ShotRow[] }) {
  const supabase = await createClient();
  const [urls, budget, { data: events }] = await Promise.all([
    signedUrls(supabase, shots.flatMap((s) => [s.img_path, s.src_path])),
    projectBudget(supabase, project.id),
    supabase
      .from("review_events")
      .select("shot_id, decision, commentaire, at")
      .in("shot_id", shots.map((s) => s.id))
      .order("at", { ascending: false }),
  ]);
  const lastComment = new Map<string, string | null>();
  for (const e of events ?? []) if (!lastComment.has(e.shot_id)) lastComment.set(e.shot_id, e.decision === "à revoir" ? e.commentaire || "à revoir" : null);

  const cost = estimateImages(shots.length, budget.test);
  const check = checkBudget(budget.depense, budget.plafond, cost);

  return (
    <div className="grid gap-4">
      <ImagesAction
        projectId={project.id}
        total={shots.length}
        withImg={shots.filter((s) => s.img_path).length}
        me={shots.filter((s) => s.valid_me).length}
        client={shots.filter((s) => s.valid_client).length}
        cost={cost}
        budgetNote={check.message}
      />
      <Section title={`Images · ${shots.length}`}>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shots.map((s) => (
            <ShotCard
              key={s.id}
              projectId={project.id}
              comment={lastComment.get(s.id) ?? null}
              shot={{
                id: s.id,
                n: s.n,
                scene: s.scene,
                img: s.img_path ? (urls[s.img_path] ?? null) : null,
                render: s.src_path ? (urls[s.src_path] ?? null) : null,
                me: s.valid_me,
                client: s.valid_client,
              }}
            />
          ))}
        </ul>
      </Section>
    </div>
  );
}
