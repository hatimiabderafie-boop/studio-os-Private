"use client";

import { useState, useTransition } from "react";
import { Check, Link2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clientValidatedAll, requestImages, reviewLink } from "@/app/(studio)/projets/[id]/images-actions";

type Props = {
  projectId: string;
  total: number;
  withImg: number;
  me: number;
  client: number;
  cost: number;
  budgetNote: string | null;
};

export function ImagesAction({ projectId, total, withImg, me, client, cost, budgetNote }: Props) {
  const [msg, setMsg] = useState<{ error?: string; info?: string; link?: string }>({});
  const [pending, start] = useTransition();
  const allDone = total > 0 && client === total;

  let title = `Générer ${total} images réalistes`;
  let text = `Seedream 5.5 avec le rendu 3D et tes références · ${cost.toLocaleString("fr-FR")} crédits estimés.`;
  if (withImg > 0) {
    title = allDone ? "Images validées" : "Valide les images";
    text = allDone ? "L'étape Film est ouverte." : `Moi ${me}/${total} · Client ${client}/${total}`;
  }

  const share = () =>
    start(async () => {
      const r = await reviewLink(projectId);
      if (!r.token) return setMsg({ error: r.error });
      const link = `${window.location.origin}/portail/${r.token}`;
      try {
        if (navigator.share) await navigator.share({ title: "Validation des images", url: link });
        else await navigator.clipboard.writeText(link);
      } catch {}
      setMsg({ link });
    });

  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 md:flex-row md:items-center md:justify-between md:p-5">
      <div className="grid gap-1">
        <h2 className="text-[17px]">{title}</h2>
        <p className="text-[13px] text-mute">{text}</p>
        {budgetNote && withImg === 0 ? <p className="text-[13px] text-warn">{budgetNote}</p> : null}
        {msg.error ? <p className="text-[13px] text-bad">{msg.error}</p> : null}
        {msg.info ? <p className="text-[13px] text-warn">{msg.info}</p> : null}
        {msg.link ? <p className="break-all text-[12px] text-mute">Lien copié : {msg.link}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {withImg === 0 ? (
          <Button
            variant="primary"
            size="lg"
            disabled={pending}
            onClick={() => start(async () => setMsg(await requestImages(projectId, null)))}
          >
            <Sparkles className="size-4" aria-hidden /> Générer · {cost.toLocaleString("fr-FR")} cr
          </Button>
        ) : allDone ? null : (
          <>
            <Button variant="secondary" disabled={pending || me === 0} onClick={share}>
              <Link2 className="size-4" aria-hidden /> Lien client
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={pending || me < total}
              onClick={() => start(async () => setMsg(await clientValidatedAll(projectId)))}
            >
              <Check className="size-4" aria-hidden /> Le client a tout validé
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
