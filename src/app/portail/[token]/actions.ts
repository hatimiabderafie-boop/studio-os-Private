"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function decide(token: string, shotId: string, decision: "validé" | "à revoir", comment: string) {
  if (!/^[0-9a-f]{48}$/.test(token)) return { error: "Lien invalide." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("portal_decide", {
    p_token: token,
    p_shot: shotId,
    p_decision: decision,
    p_comment: comment.slice(0, 1000),
  });
  if (error) return { error: error.message.includes("expiré") ? "Ce lien a expiré." : "Enregistrement impossible, réessayez." };
  revalidatePath(`/portail/${token}`);
  return { ok: true };
}
