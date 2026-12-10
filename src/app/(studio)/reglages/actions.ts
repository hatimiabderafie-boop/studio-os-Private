"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET } from "@/lib/storage";

export type SettingsState = { error?: string; ok?: boolean };

export async function saveAgentName(_prev: SettingsState, f: FormData): Promise<SettingsState> {
  const name = String(f.get("agent_name") ?? "").trim().slice(0, 40);
  if (!name) return { error: "Donne un nom à l'agent." };
  const supabase = await createClient();
  const { error } = await supabase.from("settings").update({ agent_name: name }).eq("id", true);
  if (error) return { error: "Non enregistré." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setAgentLogo(path: string | null): Promise<SettingsState> {
  if (path && !/^settings\/logo-[\w.-]+$/.test(path)) return { error: "Chemin invalide." };
  const supabase = await createClient();
  const { data: old } = await supabase.from("settings").select("agent_logo_path").maybeSingle();
  const { error } = await supabase.from("settings").update({ agent_logo_path: path }).eq("id", true);
  if (error) return { error: "Non enregistré." };
  if (old?.agent_logo_path && old.agent_logo_path !== path) {
    await supabase.storage.from(BUCKET).remove([old.agent_logo_path]);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
