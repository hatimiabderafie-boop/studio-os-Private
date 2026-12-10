"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { JOURNAL_STATUTS, JOURNAL_TYPES, type JournalStatut } from "@/lib/domain";

export type JournalFormState = { error?: string };

export async function createEntry(_p: JournalFormState, f: FormData): Promise<JournalFormState> {
  const v = (k: string) => {
    const s = String(f.get(k) ?? "").trim();
    return s === "" ? null : s;
  };
  const type = v("type");
  const texte = v("texte");
  if (!type || !(JOURNAL_TYPES as readonly string[]).includes(type)) return { error: "Choisis le type." };
  if (!texte) return { error: "Écris ce qui s'est passé." };
  const supabase = await createClient();
  const { error } = await supabase.from("journal").insert({
    type,
    texte,
    cause: v("cause"),
    action: v("action"),
    section: v("section"),
    source: v("source") ?? "Abderafie",
    project_id: v("project_id"),
    lien: v("lien"),
  });
  if (error) return { error: "Entrée non créée." };
  revalidatePath("/journal");
  redirect("/journal");
}

/** Proposé → validé ou rejeté ; validé → appliqué. */
export async function setStatut(id: string, statut: JournalStatut) {
  if (!JOURNAL_STATUTS.includes(statut)) return;
  const supabase = await createClient();
  await supabase.from("journal").update({ statut }).eq("id", id);
  revalidatePath("/journal");
}
