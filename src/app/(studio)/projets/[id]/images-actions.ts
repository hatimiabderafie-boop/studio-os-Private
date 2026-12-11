"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBudget, estimateClips, estimateImages, projectBudget } from "@/lib/spend";
import { wakeWorker } from "@/lib/worker";
import type { ActionResult } from "./plan3d-actions";

async function enqueue(projectId: string, action: "images" | "videos", shotIds: string[] | null, info: string | null): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").insert({ project_id: projectId, action, shot_ids: shotIds ?? [] });
  if (error) return { error: error.code === "23505" ? "Une production est déjà en cours." : "Lancement impossible." };
  const awake = await wakeWorker();
  revalidatePath(`/projets/${projectId}`);
  return { ok: true, info: info ?? (awake ? undefined : "Job en file d'attente : le worker n'est pas encore installé.") };
}

/** Lancer (ou refaire) des images : le plafond est contrôlé ici (§2.2) puis encore par le worker avant chaque appel. */
export async function requestImages(projectId: string, shotIds: string[] | null): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("path_ok").eq("id", projectId).maybeSingle();
  if (!p?.path_ok) return { error: "Valide d'abord le trajet." };
  let q = supabase.from("shots").select("id", { count: "exact", head: true }).eq("project_id", projectId);
  if (shotIds) q = q.in("id", shotIds);
  const { count } = await q;
  if (!count) return { error: "Aucune image à produire." };
  const b = await projectBudget(supabase, projectId);
  const check = checkBudget(b.depense, b.plafond, estimateImages(count, b.test));
  if (!check.allowed) return { error: check.message ?? "Refusé." };
  return enqueue(projectId, "images", shotIds, check.message);
}

/** Lancer les clips : exige les 2 validations (Moi + Client) de toutes les images. */
export async function requestVideos(projectId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: shots } = await supabase.from("shots").select("img_path, valid_me, valid_client, clip_path").eq("project_id", projectId);
  if (!shots || shots.length < 2) return { error: "Il faut au moins 2 images." };
  if (shots.some((s) => !s.img_path || !s.valid_me || !s.valid_client))
    return { error: "Toutes les images doivent être validées par toi et par le client avant les vidéos." };
  const todo = shots.slice(0, -1).filter((s) => !s.clip_path).length;
  if (!todo) return { error: "Tous les clips existent déjà." };
  const b = await projectBudget(supabase, projectId);
  const check = checkBudget(b.depense, b.plafond, estimateClips(todo, b.test));
  if (!check.allowed) return { error: check.message ?? "Refusé." };
  return enqueue(projectId, "videos", null, check.message);
}

export async function setValidation(
  projectId: string,
  shotId: string,
  who: "me" | "client",
  value: boolean,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: s } = await supabase.from("shots").select("img_path, valid_me").eq("id", shotId).eq("project_id", projectId).maybeSingle();
  if (!s) return { error: "Image introuvable." };
  if (!s.img_path) return { error: "Pas encore d'image réaliste à valider." };
  if (who === "client" && value && !s.valid_me) return { error: "Valide d'abord toi-même cette image." };
  const patch = who === "me" ? { valid_me: value, ...(value ? {} : { valid_client: false }) } : { valid_client: value };
  const { error } = await supabase.from("shots").update(patch).eq("id", shotId);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath(`/projets/${projectId}`);
  return { ok: true };
}

/** « Le client a tout validé » : seulement sur la parole d'Abderafie, et seulement les images qu'il a validées. */
export async function clientValidatedAll(projectId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: shots } = await supabase.from("shots").select("id, img_path, valid_me").eq("project_id", projectId);
  if (!shots?.length) return { error: "Aucune image." };
  if (shots.some((s) => !s.img_path || !s.valid_me)) return { error: "Toutes les images doivent exister et être validées par toi d'abord." };
  const { error } = await supabase.from("shots").update({ valid_client: true }).eq("project_id", projectId);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath(`/projets/${projectId}`);
  return { ok: true };
}

/** Lien du portail client (sans compte, expire après 14 jours). Réutilise un lien encore valide. */
export async function reviewLink(projectId: string): Promise<ActionResult & { token?: string }> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("client_reviews")
    .select("token")
    .eq("project_id", projectId)
    .gt("expires_at", new Date(Date.now() + 2 * 86400e3).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return { ok: true, token: existing.token };
  const { data, error } = await supabase.from("client_reviews").insert({ project_id: projectId }).select("token").single();
  if (error || !data) return { error: "Création du lien impossible." };
  return { ok: true, token: data.token };
}
