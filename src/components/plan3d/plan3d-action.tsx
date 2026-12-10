"use client";

import { useState, useTransition } from "react";
import { Check, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cancelJob, reopenPath, requestPlan3d, validatePath } from "@/app/(studio)/projets/[id]/plan3d-actions";

type Props = {
  projectId: string;
  jobId: string | null;
  jobActive: boolean;
  jobWaiting: boolean;
  hasResult: boolean;
  canValidate: boolean;
  pathOk: boolean;
};

export function Plan3dAction({ projectId, jobId, jobActive, jobWaiting, hasResult, canValidate, pathOk }: Props) {
  const [msg, setMsg] = useState<{ error?: string; info?: string }>({});
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string; info?: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg({ error: r.error, info: r.info });
    });

  let title = "Construire le modèle 3D";
  let text = "Lecture du plan, modèle aux cotes, trajet caméra, rendus et aperçus. Gratuit (0 crédit).";
  if (jobActive) {
    title = "Calcul en cours…";
    text = "Tu peux fermer la page : le travail continue sur le serveur.";
  } else if (pathOk) {
    title = "Trajet validé";
    text = "L'étape Images est ouverte.";
  } else if (hasResult) {
    title = canValidate ? "Vérifie le trajet" : "Trajet à refaire";
    text = canValidate
      ? "Regarde la vue de dessus et les aperçus. Si le mouvement est bon, valide."
      : "Le vérificateur a trouvé un problème (voir ci-dessous). Corrige la spec puis relance.";
  }

  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 md:flex-row md:items-center md:justify-between md:p-5">
      <div className="grid gap-1">
        <h2 className="text-[17px]">{title}</h2>
        <p className="text-[13px] text-mute">{text}</p>
        {msg.error ? <p className="text-[13px] text-bad">{msg.error}</p> : null}
        {msg.info ? <p className="text-[13px] text-warn">{msg.info}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {pathOk ? (
          <Button variant="ghost" disabled={pending} onClick={() => run(() => reopenPath(projectId))}>
            Rouvrir le trajet
          </Button>
        ) : jobActive ? (
          jobWaiting && jobId ? (
            <Button variant="ghost" disabled={pending} onClick={() => run(() => cancelJob(projectId, jobId))}>
              Annuler
            </Button>
          ) : null
        ) : (
          <>
            {hasResult && (
              <Button variant={canValidate ? "secondary" : "primary"} size={canValidate ? "md" : "lg"} disabled={pending} onClick={() => run(() => requestPlan3d(projectId))}>
                <RotateCcw className="size-4" aria-hidden />
                Recalculer
              </Button>
            )}
            {hasResult && canValidate ? (
              <Button variant="primary" size="lg" disabled={pending} onClick={() => run(() => validatePath(projectId))}>
                <Check className="size-4" aria-hidden />
                Valider le trajet
              </Button>
            ) : !hasResult ? (
              <Button variant="primary" size="lg" disabled={pending} onClick={() => run(() => requestPlan3d(projectId))}>
                <Play className="size-4" aria-hidden />
                {pending ? "Lancement…" : "Construire (0 crédit)"}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
