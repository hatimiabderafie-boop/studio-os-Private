import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Client, JournalEntry, Project, Ref } from "@/lib/domain";

export type ProjectRow = Project & { client: { id: string; nom: string } | null; depense: number };

export async function listProjects(): Promise<ProjectRow[]> {
  const supabase = await createClient();
  const [{ data: projects }, { data: spend }] = await Promise.all([
    supabase.from("projects").select("*, client:clients(id, nom)").order("updated_at", { ascending: false }),
    supabase.from("project_spend").select("project_id, depense"),
  ]);
  const byId = new Map((spend ?? []).map((s) => [s.project_id as string, Number(s.depense)]));
  return ((projects ?? []) as ProjectRow[]).map((p) => ({ ...p, depense: byId.get(p.id) ?? 0 }));
}

export async function getProject(id: string) {
  const supabase = await createClient();
  const [{ data: project }, { data: refs }, { data: spend }] = await Promise.all([
    supabase.from("projects").select("*, client:clients(id, nom)").eq("id", id).maybeSingle(),
    supabase.from("refs").select("*").eq("project_id", id).order("ordre"),
    supabase.from("project_spend").select("depense").eq("project_id", id).maybeSingle(),
  ]);
  if (!project) return null;
  return {
    project: { ...(project as ProjectRow), depense: Number(spend?.depense ?? 0) },
    refs: (refs ?? []) as Ref[],
  };
}

export async function listClients(): Promise<Client[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").order("nom");
  return (data ?? []) as Client[];
}

export async function libraryOptions() {
  const supabase = await createClient();
  const { data } = await supabase.from("library").select("id, kind, titre").in("kind", ["preset", "look"]).order("ordre");
  const rows = data ?? [];
  return {
    presets: rows.filter((r) => r.kind === "preset").map((r) => r.titre as string),
    looks: rows.filter((r) => r.kind === "look").map((r) => r.titre as string),
  };
}

export async function listJournal(statut?: string): Promise<JournalEntry[]> {
  const supabase = await createClient();
  let q = supabase.from("journal").select("*").order("date", { ascending: false }).order("created_at", { ascending: false });
  if (statut) q = q.eq("statut", statut);
  const { data } = await q;
  return (data ?? []) as JournalEntry[];
}

export type JobRow = {
  id: string;
  action: string;
  statut: "demandé" | "en cours" | "terminé" | "bloqué" | "erreur";
  raison: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type ShotRow = {
  id: string;
  n: number;
  scene: string | null;
  action: string | null;
  move: string | null;
  move_preview_path: string | null;
  src_path: string | null;
  img_path: string | null;
  valid_me: boolean;
  valid_client: boolean;
  note: string | null;
};

export async function getPipeline(projectId: string, action: string) {
  const supabase = await createClient();
  const [{ data: job }, { data: shots }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, action, statut, raison, created_at, started_at, finished_at")
      .eq("project_id", projectId)
      .eq("action", action)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("shots").select("*").eq("project_id", projectId).order("n"),
  ]);
  let logs: string[] = [];
  if (job) {
    const { data } = await supabase.from("job_logs").select("ligne").eq("job_id", job.id).order("at", { ascending: false }).limit(40);
    logs = (data ?? []).map((l) => l.ligne as string).reverse();
  }
  return { job: (job as JobRow | null) ?? null, logs, shots: (shots ?? []) as ShotRow[] };
}
