import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Tarifs Higgsfield relevés le 10/12/2026 (CLAUDE.md §6). Indicatifs : à re-vérifier par l'API
 * d'estimation avant chaque appel payant (le worker le fera quand la génération sera branchée).
 */
export const PRICES = {
  image_test: 1, // Seedream 5.5, 1K
  image_final: 1.5, // Seedream 5.5, 2K
  clip_a_720: 12.5, // Kling 4.0 video-edit
  clip_a_1080: 18.75,
  clip_b_720: 35, // Seedance 2.5 omni_reference
} as const;

export function estimateImages(count: number, test: boolean) {
  return count * (test ? PRICES.image_test : PRICES.image_final);
}

export function estimateClips(count: number, test: boolean) {
  return count * (test ? PRICES.clip_a_720 : PRICES.clip_a_1080);
}

export type BudgetCheck = { allowed: boolean; warn: boolean; after: number; message: string | null };

/** Règle §2.2 : avertir à 80 %, refuser au-delà du plafond. */
export function checkBudget(depense: number, plafond: number, cost: number): BudgetCheck {
  const after = depense + cost;
  if (!(plafond > 0)) return { allowed: false, warn: false, after, message: "Aucun plafond sur ce projet : fixe-le dans les réglages du projet." };
  if (after > plafond)
    return {
      allowed: false,
      warn: false,
      after,
      message: `Refusé : ${fmt(after)} crédits dépasseraient le plafond (${fmt(plafond)}). Monte le plafond ou réduis la demande.`,
    };
  const warn = after >= plafond * 0.8;
  return { allowed: true, warn, after, message: warn ? `Attention : ${fmt(after)} / ${fmt(plafond)} crédits après cette action (≥ 80 %).` : null };
}

export async function projectBudget(supabase: SupabaseClient, projectId: string) {
  const [{ data: p }, { data: s }] = await Promise.all([
    supabase.from("projects").select("plafond, test").eq("id", projectId).maybeSingle(),
    supabase.from("project_spend").select("depense").eq("project_id", projectId).maybeSingle(),
  ]);
  return { plafond: Number(p?.plafond ?? 0), test: Boolean(p?.test ?? true), depense: Number(s?.depense ?? 0) };
}

function fmt(n: number) {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}
