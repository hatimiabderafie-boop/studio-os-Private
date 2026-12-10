import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { getProject } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/storage";
import { STEPS, stepState, type StepKey } from "@/lib/domain";
import { ProjectHeader } from "@/components/projects/project-header";
import { Stepper } from "@/components/projects/stepper";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/empty-state";
import { PlanUpload } from "@/components/brief/plan-upload";
import { RefsManager } from "@/components/brief/refs-manager";
import { BriefTextForm } from "@/components/brief/brief-text-form";
import { BriefAction } from "@/components/brief/brief-action";
import { Plan3dStep } from "@/components/plan3d/plan3d-step";
import { ImagesStep } from "@/components/images/images-step";
import type { ShotRow } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/projets/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = await getProject(id);
  return { title: data?.project.nom ?? "Projet" };
}

const NEXT_PHASE: Record<Exclude<StepKey, "brief" | "plan3d" | "images">, { title: string; text: string }> = {
  film: {
    title: "Film",
    text: "Clips, montage et livraison. Arrive en Phase 4.",
  },
};

export default async function ProjetPage({ params, searchParams }: PageProps<"/projets/[id]">) {
  const { id } = await params;
  const { etape } = await searchParams;
  const data = await getProject(id);
  if (!data) notFound();
  const { project, refs } = data;

  const supabase = await createClient();
  const { data: shotRows } = await supabase.from("shots").select("*").eq("project_id", project.id).order("n");
  const shots = (shotRows ?? []) as ShotRow[];
  const imagesOk = shots.length > 0 && shots.every((s) => s.img_path && s.valid_me && s.valid_client);
  const { done, open, current } = stepState(project, imagesOk);
  const wanted = STEPS.find((s) => s.key === etape)?.key;
  const selected: StepKey = wanted && open[wanted] ? wanted : current;

  const urls = await signedUrls(supabase, [project.plan_path, ...refs.map((r) => r.path)]);
  const locked = project.brief_ok;
  const needsPlan = ["walkthrough", "plan_3d"].includes(project.livrable);

  return (
    <>
      <ProjectHeader project={project} />
      <Stepper projectId={project.id} selected={selected} done={done} open={open} />

      {selected === "brief" ? (
        <div className="grid gap-4">
          <BriefAction
            projectId={project.id}
            ok={project.brief_ok}
            pathOk={project.path_ok}
            checks={[
              { label: "Plan 2D", done: Boolean(project.plan_path), optional: !needsPlan },
              { label: "Finitions", done: Boolean(project.finitions?.trim()) },
              { label: `Références ${refs.length}/8`, done: refs.length > 0, optional: true },
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Plan 2D">
              <PlanUpload
                projectId={project.id}
                url={project.plan_path ? (urls[project.plan_path] ?? null) : null}
                isPdf={Boolean(project.plan_path?.toLowerCase().endsWith(".pdf"))}
                locked={locked}
              />
            </Section>
            <Section title="Finitions et faits">
              <BriefTextForm project={project} locked={locked} />
            </Section>
          </div>
          <Section title="Images de référence">
            <RefsManager projectId={project.id} refs={refs.map((r) => ({ ...r, url: urls[r.path] }))} locked={locked} />
          </Section>
        </div>
      ) : selected === "plan3d" ? (
        <Plan3dStep project={project} />
      ) : selected === "images" ? (
        <ImagesStep project={project} shots={shots} />
      ) : (
        <EmptyState title={NEXT_PHASE[selected].title}>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden />
            {NEXT_PHASE[selected].text}
          </span>
        </EmptyState>
      )}
    </>
  );
}
