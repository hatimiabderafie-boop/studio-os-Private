"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BUCKET } from "@/lib/storage";
import { LIVRABLES, MAX_REFS } from "@/lib/domain";

export type FormState = { error?: string; ok?: boolean };

const str = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const num = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").replace(/\s/g, "").replace(",", ".");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

async function resolveClient(supabase: Awaited<ReturnType<typeof createClient>>, f: FormData) {
  const nouveau = str(f, "nouveau_client");
  if (nouveau) {
    const { data, error } = await supabase.from("clients").insert({ nom: nouveau }).select("id").single();
    if (error) throw new Error("Client non créé.");
    return data.id as string;
  }
  return str(f, "client_id");
}

export async function createProject(_prev: FormState, f: FormData): Promise<FormState> {
  const nom = str(f, "nom");
  const livrable = str(f, "livrable");
  const plafond = num(f, "plafond");
  if (!nom) return { error: "Donne un nom au projet." };
  if (!LIVRABLES.some((l) => l.value === livrable)) return { error: "Choisis le livrable." };
  if (plafond == null || Number.isNaN(plafond) || plafond <= 0) {
    return { error: "Le plafond de crédits est obligatoire (règle : aucune dépense sans plafond)." };
  }

  const supabase = await createClient();
  let clientId: string | null;
  try {
    clientId = await resolveClient(supabase, f);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({
      nom,
      livrable,
      plafond,
      client_id: clientId,
      format: str(f, "format") ?? "16:9",
      ville: str(f, "ville"),
      preset: str(f, "preset"),
      look: str(f, "look"),
      test: true, // mode test activé par défaut
    })
    .select("id")
    .single();
  if (error) return { error: "Projet non créé. Réessaie." };

  revalidatePath("/projets");
  redirect(`/projets/${data.id}`);
}

export async function updateProject(id: string, _prev: FormState, f: FormData): Promise<FormState> {
  const nom = str(f, "nom");
  const plafond = num(f, "plafond");
  const montant = num(f, "montant");
  const encaisse = num(f, "encaisse");
  if (!nom) return { error: "Le nom est obligatoire." };
  if (plafond == null || Number.isNaN(plafond) || plafond <= 0) return { error: "Plafond invalide." };
  if (Number.isNaN(montant) || Number.isNaN(encaisse)) return { error: "Montant invalide." };

  const supabase = await createClient();
  const { data: spent } = await supabase.from("project_spend").select("depense").eq("project_id", id).maybeSingle();
  if (spent && plafond < Number(spent.depense)) {
    return { error: `Le plafond ne peut pas être sous la dépense actuelle (${spent.depense} cr).` };
  }
  let clientId: string | null;
  try {
    clientId = await resolveClient(supabase, f);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const { error } = await supabase
    .from("projects")
    .update({
      nom,
      plafond,
      client_id: clientId,
      livrable: str(f, "livrable") ?? undefined,
      format: str(f, "format") ?? undefined,
      test: f.get("test") === "on",
      ville: str(f, "ville"),
      preset: str(f, "preset"),
      look: str(f, "look"),
      montant,
      taxe: str(f, "taxe"),
      encaisse: encaisse ?? 0,
      notes: str(f, "notes"),
    })
    .eq("id", id);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath(`/projets/${id}`);
  revalidatePath("/projets");
  revalidatePath("/clients");
  return { ok: true };
}

export async function deleteProject(id: string) {
  const supabase = await createClient();
  const { data: files } = await supabase.storage.from(BUCKET).list(`projects/${id}`, { limit: 1000 });
  if (files?.length) await supabase.storage.from(BUCKET).remove(files.map((x) => `projects/${id}/${x.name}`));
  await supabase.from("projects").delete().eq("id", id);
  revalidatePath("/projets");
  redirect("/projets");
}

export async function saveBrief(id: string, _prev: FormState, f: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({
      objectif: str(f, "objectif"),
      audience: str(f, "audience"),
      faits: str(f, "faits"),
      finitions: str(f, "finitions"),
    })
    .eq("id", id);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath(`/projets/${id}`);
  return { ok: true };
}

function ownPath(id: string, path: string) {
  return path.startsWith(`projects/${id}/`) && !path.includes("..");
}

export async function setPlan(id: string, path: string) {
  if (!ownPath(id, path)) return { error: "Chemin invalide." };
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("plan_path").eq("id", id).single();
  const { error } = await supabase.from("projects").update({ plan_path: path, plan_sheet: null }).eq("id", id);
  if (error) return { error: "Plan non enregistré." };
  if (p?.plan_path && p.plan_path !== path) await supabase.storage.from(BUCKET).remove([p.plan_path]);
  revalidatePath(`/projets/${id}`);
  return { ok: true };
}

export async function addRef(id: string, path: string, label: string) {
  if (!ownPath(id, path)) return { error: "Chemin invalide." };
  const supabase = await createClient();
  const { data: refs } = await supabase.from("refs").select("ordre").eq("project_id", id);
  const used = new Set((refs ?? []).map((r) => r.ordre as number));
  if (used.size >= MAX_REFS) {
    await supabase.storage.from(BUCKET).remove([path]);
    return { error: `${MAX_REFS} références maximum.` };
  }
  let ordre = 1;
  while (used.has(ordre)) ordre++;
  const { error } = await supabase
    .from("refs")
    .insert({ project_id: id, path, label: label.trim() || "Référence", ordre });
  if (error) return { error: "Référence non enregistrée." };
  revalidatePath(`/projets/${id}`);
  return { ok: true };
}

export async function relabelRef(projectId: string, refId: string, label: string) {
  const supabase = await createClient();
  await supabase.from("refs").update({ label: label.trim() || "Référence" }).eq("id", refId).eq("project_id", projectId);
  revalidatePath(`/projets/${projectId}`);
}

export async function deleteRef(projectId: string, refId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("refs").delete().eq("id", refId).eq("project_id", projectId).select("path").single();
  if (data?.path) await supabase.storage.from(BUCKET).remove([data.path]);
  revalidatePath(`/projets/${projectId}`);
}

/** Valide le brief : il faut le plan 2D et les finitions écrites. */
export async function validateBrief(id: string): Promise<FormState> {
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("plan_path, finitions, livrable").eq("id", id).single();
  if (!p) return { error: "Projet introuvable." };
  const needsPlan = ["walkthrough", "plan_3d"].includes(p.livrable);
  if (needsPlan && !p.plan_path) return { error: "Ajoute le plan 2D." };
  if (!p.finitions?.trim()) return { error: "Écris les finitions." };
  await supabase.from("projects").update({ brief_ok: true, brief_ok_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(`/projets/${id}`);
  revalidatePath("/projets");
  return { ok: true };
}

export async function reopenBrief(id: string) {
  const supabase = await createClient();
  await supabase.from("projects").update({ brief_ok: false, brief_ok_at: null }).eq("id", id).eq("path_ok", false);
  revalidatePath(`/projets/${id}`);
}
