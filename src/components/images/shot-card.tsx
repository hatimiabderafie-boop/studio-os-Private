"use client";

import { useState, useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { requestImages, setValidation } from "@/app/(studio)/projets/[id]/images-actions";

type Props = {
  projectId: string;
  shot: { id: string; n: number; scene: string | null; img: string | null; render: string | null; me: boolean; client: boolean };
  comment: string | null;
};

function Toggle({ on, label, disabled, onClick }: { on: boolean; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md border px-3 text-[13px] transition disabled:opacity-40",
        on ? "border-ok/40 bg-ok/10 text-ok" : "border-line bg-surface text-mute hover:bg-raised hover:text-fg",
      )}
    >
      <span className={cn("size-1.5 rounded-full", on ? "bg-ok" : "bg-mute/50")} aria-hidden />
      {label}
    </button>
  );
}

export function ShotCard({ projectId, shot, comment }: Props) {
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await fn();
      setErr(r.error ?? null);
    });
  const src = shot.img ?? shot.render;

  return (
    <li className="grid gap-2 rounded-lg border border-line bg-bg p-2.5">
      <div className="relative">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Image ${shot.n}`} className="aspect-video w-full rounded-md object-cover" />
        ) : (
          <div className="aspect-video rounded-md bg-raised" />
        )}
        <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[12px] font-medium">
          {shot.n}
          {shot.scene ? ` · ${shot.scene}` : ""}
        </span>
        {!shot.img ? (
          <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] text-mute">Rendu 3D</span>
        ) : null}
      </div>
      {comment ? <p className="text-[12.5px] text-warn">Client : {comment}</p> : null}
      <div className="flex gap-1.5">
        <Toggle on={shot.me} label="Moi" disabled={pending || !shot.img} onClick={() => act(() => setValidation(projectId, shot.id, "me", !shot.me))} />
        <Toggle
          on={shot.client}
          label="Client"
          disabled={pending || !shot.img || !shot.me}
          onClick={() => act(() => setValidation(projectId, shot.id, "client", !shot.client))}
        />
        <button
          type="button"
          title="Refaire cette image"
          disabled={pending || !shot.img}
          onClick={() => act(() => requestImages(projectId, [shot.id]))}
          className="inline-flex min-h-[36px] items-center justify-center rounded-md border border-line px-2.5 text-mute hover:bg-raised hover:text-fg disabled:opacity-40"
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
      </div>
      {err ? <p className="text-[12px] text-bad">{err}</p> : null}
    </li>
  );
}
