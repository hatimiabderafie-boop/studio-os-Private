"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { wakeWorker } from "@/lib/worker";

export type ActionResult = { error?: string; ok?: boolean; info?: string };

export async function requestPlan3d(projectId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("brief_ok, path_ok").eq("id", projectId).maybeSingle();
  if (!p) return { error: "Projet introuvable." };
  if (!p.brief_ok) return { error: "Valide d'abord le brief." };
  if (p.path_ok) return { error: "Le trajet est déjà validé." };
  const { error } = await supabase.from("jobs").insert({ project_id: projectId, action: "plan3d" });
  if (error) return { error: error.code === "23505" ? "Un calcul est déjà en cours." : "Lancement impossible." };
  const awake = await wakeWorker();
  revalidatePath(`/projets/${projectId}`);
  return { ok: true, info: awake ? undefined : "Job en file d'attente : le worker n'est pas encore installé." };
}

export async function cancelJob(projectId: string, jobId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("jobs")
    .update({ statut: "erreur", raison: "Annulé par Abderafie.", finished_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("statut", "demandé");
  if (error) return { error: "Annulation impossible." };
  revalidatePath(`/projets/${projectId}`);
  return { ok: true };
}

export async function validatePath(projectId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("path_report, path_ok").eq("id", projectId).maybeSingle();
  const report = p?.path_report as { verdict?: string; walls_crossed?: number } | null;
  if (!report) return { error: "Aucun trajet calculé." };
  if ((report.walls_crossed ?? 0) > 0) return { error: "Le trajet traverse un mur : impossible de le valider." };
  if (report.verdict !== "OK") return { error: "Le vérificateur demande de refaire le trajet." };
  const { count } = await supabase.from("shots").select("id", { count: "exact", head: true }).eq("project_id", projectId);
  if (!count) return { error: "Aucun point de passage." };
  const { error } = await supabase
    .from("projects")
    .update({ path_ok: true, path_ok_at: new Date().toISOString() })
    .eq("id", projectId);
  if (error) return { error: "Validation impossible." };
  revalidatePath(`/projets/${projectId}`);
  return { ok: true };
}

export async function reopenPath(projectId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("shots")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .not("img_path", "is", null);
  if (count) return { error: "Des images existent déjà : le trajet ne peut plus changer." };
  const { error } = await supabase.from("projects").update({ path_ok: false, path_ok_at: null }).eq("id", projectId);
  if (error) return { error: "Impossible." };
  revalidatePath(`/projets/${projectId}`);
  return { ok: true };
}

type Spec = { rooms?: unknown[]; openings?: unknown[]; walkthrough?: { waypoints?: unknown[] } };

export async function saveSpec(projectId: string, text: string): Promise<ActionResult> {
  let spec: Spec | null = null;
  if (text.trim()) {
    try {
      spec = JSON.parse(text) as Spec;
    } catch {
      return { error: "JSON invalide." };
    }
    if (!Array.isArray(spec.rooms) || spec.rooms.length === 0) return { error: "Il manque « rooms »." };
    if (!Array.isArray(spec.openings)) return { error: "Il manque « openings »." };
    if (!Array.isArray(spec.walkthrough?.waypoints) || spec.walkthrough.waypoints.length < 2)
      return { error: "Il manque « walkthrough.waypoints » (2 points mini)." };
  }
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("path_ok").eq("id", projectId).maybeSingle();
  if (p?.path_ok) return { error: "Trajet validé : rouvre-le d'abord." };
  const { error } = await supabase.from("projects").update({ spec }).eq("id", projectId);
  if (error) return { error: "Non enregistré." };
  revalidatePath(`/projets/${projectId}`);
  return { ok: true };
}
