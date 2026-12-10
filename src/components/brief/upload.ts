"use client";

import { browserClient } from "@/lib/supabase/browser";

export const BUCKET = "studio";

function ext(file: File) {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return file.type.split("/")[1] ?? "bin";
}

/** Envoie un fichier dans le bucket privé, sous projects/{id}/. Renvoie le chemin. */
export async function uploadProjectFile(projectId: string, file: File, prefix: string) {
  const path = `projects/${projectId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext(file)}`;
  const { error } = await browserClient().storage.from(BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw new Error(error.message.includes("size") ? "Fichier trop lourd (50 Mo max)." : "Envoi impossible.");
  return path;
}
