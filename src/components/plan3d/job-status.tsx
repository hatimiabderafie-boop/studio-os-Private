"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Chip, type Tone } from "@/components/ui/chip";
import type { JobRow } from "@/lib/data";

const TONE: Record<JobRow["statut"], Tone> = {
  demandé: "vio",
  "en cours": "blue",
  terminé: "ok",
  bloqué: "warn",
  erreur: "bad",
};

/** Statut d'un job + journal. Rafraîchit la page toutes les 4 s tant que le job tourne. */
export function JobStatus({ job, logs }: { job: JobRow; logs: string[] }) {
  const router = useRouter();
  const active = job.statut === "demandé" || job.statut === "en cours";
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [active, router]);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-mute">
        <Chip tone={TONE[job.statut]}>{job.statut === "demandé" ? "en attente" : job.statut}</Chip>
        <span>{new Date(job.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
        {job.raison ? <span className={job.statut === "erreur" ? "text-bad" : "text-warn"}>{job.raison}</span> : null}
      </div>
      {logs.length > 0 && (
        <pre className="max-h-48 overflow-y-auto rounded-lg border border-line bg-bg p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-mute">
          {logs.join("\n")}
        </pre>
      )}
    </div>
  );
}
