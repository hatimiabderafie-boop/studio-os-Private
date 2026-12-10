"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ClientFormState = { error?: string; ok?: boolean };

function fields(f: FormData) {
  const v = (k: string) => {
    const s = String(f.get(k) ?? "").trim();
    return s === "" ? null : s;
  };
  return { nom: v("nom"), ville: v("ville"), contact: v("contact"), telephone: v("telephone"), notes: v("notes") };
}

export async function createClientAction(_p: ClientFormState, f: FormData): Promise<ClientFormState> {
  const data = fields(f);
  if (!data.nom) return { error: "Le nom est obligatoire." };
  const supabase = await createClient();
  const { error } = await supabase.from("clients").insert(data);
  if (error) return { error: "Client non créé." };
  revalidatePath("/clients");
  redirect("/clients");
}

export async function updateClientAction(id: string, _p: ClientFormState, f: FormData): Promise<ClientFormState> {
  const data = fields(f);
  if (!data.nom) return { error: "Le nom est obligatoire." };
  const supabase = await createClient();
  const { error } = await supabase.from("clients").update(data).eq("id", id);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return { ok: true };
}

export async function deleteClientAction(id: string) {
  const supabase = await createClient();
  await supabase.from("clients").delete().eq("id", id);
  revalidatePath("/clients");
  redirect("/clients");
}
