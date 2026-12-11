import { AlertTriangle, CircleX, Wrench } from "lucide-react";
import { getPipeline } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/storage";
import type { Project } from "@/lib/domain";
import { Section } from "@/components/ui/section";
import { Chip } from "@/components/ui/chip";
import { JobStatus } from "./job-status";
import { Plan3dAction } from "./plan3d-action";
import { SpecEditor } from "./spec-editor";

export async function Plan3dStep({ project }: { project: Project }) {
  const { job, logs, shots } = await getPipeline(project.id, "plan3d");
  const supabase = await createClient();
  const urls = await signedUrls(supabase, [
    project.path_img,
    ...shots.flatMap((s) => [s.src_path, s.move_preview_path]),
  ]);
  const report = project.path_report;
  const active = job?.statut === "demandé" || job?.statut === "en cours";
  const canValidate = Boolean(report && report.verdict === "OK" && report.walls_crossed === 0 && shots.length > 1);
  const segments = shots.slice(0, -1);

  return (
    <div className="grid gap-4">
      <Plan3dAction
        projectId={project.id}
        jobId={job?.id ?? null}
        jobActive={active}
        jobWaiting={job?.statut === "demandé"}
        hasResult={Boolean(report)}
        canValidate={canValidate}
        pathOk={project.path_ok}
      />

      {job && (active || job.statut !== "terminé") ? (
        <Section title="Calcul">
          <JobStatus job={job} logs={logs} />
        </Section>
      ) : null}

      {report ? (
        <Section
          title="Vue de dessus"
          aside={
            <div className="flex flex-wrap gap-1.5">
              <Chip tone={report.verdict === "OK" ? "ok" : "bad"}>Vérificateur : {report.verdict}</Chip>
              <Chip tone={report.walls_crossed ? "bad" : "ok"}>{report.walls_crossed} mur traversé</Chip>
              {report.points ? <Chip>{report.points} points</Chip> : null}
              {report.seconds_total ? <Chip>{Math.round(report.seconds_total)} s</Chip> : null}
            </div>
          }
        >
          {project.path_img && urls[project.path_img] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urls[project.path_img]} alt="Vue de dessus avec le trajet caméra" className="w-full rounded-lg border border-line" />
          ) : null}
          {report.errors.length + report.warnings.length + (report.fixes?.length ?? 0) > 0 && (
            <ul className="mt-3 grid gap-1.5 text-[13px]">
              {report.errors.map((e) => (
                <li key={e} className="flex gap-2 text-bad"><CircleX className="mt-0.5 size-3.5 shrink-0" aria-hidden />{e}</li>
              ))}
              {report.warnings.map((e) => (
                <li key={e} className="flex gap-2 text-warn"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{e}</li>
              ))}
              {(report.fixes ?? []).map((e) => (
                <li key={e} className="flex gap-2 text-mute"><Wrench className="mt-0.5 size-3.5 shrink-0" aria-hidden />{e}</li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}

      {shots.some((s) => s.src_path) && (
        <Section title={`Images du trajet · ${shots.length} points de passage`}>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shots.map((s) => {
              const u = s.src_path ? urls[s.src_path] : null;
              return (
                <li key={s.id} className="grid gap-1.5">
                  {u ? (
                    <a href={u} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={u} alt={`Point ${s.n}`} loading="lazy" className="aspect-video w-full object-cover" />
                    </a>
                  ) : (
                    <div className="aspect-video rounded-lg bg-raised" />
                  )}
                  <p className="text-[12.5px] text-mute">
                    <b className="font-medium text-fg">{s.n}</b>
                    {s.scene ? ` · ${s.scene}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {segments.length > 0 && (
        <Section title={`Aperçus du mouvement · ${segments.length} segments`}>
          <ol className="grid gap-4 md:grid-cols-2">
            {segments.map((s, i) => {
              const next = shots[i + 1];
              const video = s.move_preview_path ? urls[s.move_preview_path] : null;
              return (
                <li key={s.id} className="grid gap-2 rounded-lg border border-line bg-bg p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[14px] font-semibold">
                      {s.n} → {next.n}
                    </span>
                    <span className="truncate text-[12px] text-mute">{[s.scene, next.scene].filter(Boolean).join(" → ")}</span>
                  </div>
                  {video ? (
                    <video src={video} controls muted playsInline preload="metadata" className="aspect-video w-full rounded-md bg-black" />
                  ) : (
                    <div className="grid grid-cols-2 gap-1">
                      {[s.src_path, next.src_path].map((p, k) =>
                        p && urls[p] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={k} src={urls[p]} alt="" className="aspect-video w-full rounded-md object-cover" />
                        ) : (
                          <div key={k} className="aspect-video rounded-md bg-raised" />
                        ),
                      )}
                    </div>
                  )}
                  {s.move ? <p className="text-[13px] leading-relaxed text-mute">{s.move}</p> : null}
                </li>
              );
            })}
          </ol>
        </Section>
      )}

      <SpecEditor projectId={project.id} initial={project.spec ? JSON.stringify(project.spec, null, 1) : ""} locked={project.path_ok || active} />
    </div>
  );
}
