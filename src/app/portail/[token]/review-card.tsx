"use client";

import { useState, useTransition } from "react";
import { Check, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { decide } from "./actions";

type Shot = { id: string; n: number; scene: string | null; url: string | null; decision: string | null; commentaire: string | null };

export function ReviewCard({ token, shot }: { token: string; shot: Shot }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = (d: "validé" | "à revoir") =>
    start(async () => {
      const r = await decide(token, shot.id, d, d === "à revoir" ? text : "");
      setErr(r.error ?? null);
      if (!r.error) setOpen(false);
    });
  const ok = shot.decision === "validé";
  const redo = shot.decision === "à revoir";

  return (
    <li className="grid gap-3 rounded-card border border-line bg-surface p-3">
      <div className="relative">
        {shot.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt={`Image ${shot.n}`} className="w-full rounded-lg" />
        ) : (
          <div className="aspect-video rounded-lg bg-raised" />
        )}
        <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-[13px] font-medium">
          {shot.n}
          {shot.scene ? ` · ${shot.scene}` : ""}
        </span>
      </div>
      {redo && shot.commentaire ? <p className="text-[13px] text-warn">Votre commentaire : {shot.commentaire}</p> : null}
      {open ? (
        <div className="grid gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Qu'est-ce qui doit changer ?"
            className="w-full rounded-lg border border-line bg-bg p-3 text-[15px] outline-none focus:border-line-strong"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="min-h-[46px] flex-1 rounded-lg border border-line text-[15px] text-mute">
              Annuler
            </button>
            <button
              type="button"
              disabled={pending || !text.trim()}
              onClick={() => send("à revoir")}
              className="min-h-[46px] flex-1 rounded-lg bg-acc text-[15px] font-medium text-white disabled:opacity-40"
            >
              Envoyer
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => send("validé")}
            className={cn(
              "inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg text-[15px] font-medium disabled:opacity-40",
              ok ? "border border-ok/40 bg-ok/10 text-ok" : "bg-acc text-white",
            )}
          >
            <Check className="size-4" aria-hidden /> {ok ? "Validée" : "Valider"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setOpen(true)}
            className={cn(
              "inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg border text-[15px] disabled:opacity-40",
              redo ? "border-warn/40 bg-warn/10 text-warn" : "border-line text-fg",
            )}
          >
            <MessageSquare className="size-4" aria-hidden /> {redo ? "À revoir" : "Commenter"}
          </button>
        </div>
      )}
      {err ? <p className="text-[13px] text-bad">{err}</p> : null}
    </li>
  );
}
