import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "studio";

/** URLs signées (bucket privé), valables 1 h. */
export async function signedUrls(supabase: SupabaseClient, paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return {} as Record<string, string>;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(list, 3600);
  const out: Record<string, string> = {};
  for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}
