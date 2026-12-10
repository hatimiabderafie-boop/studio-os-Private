"use client";

import { useRef, useState, useTransition } from "react";
import { FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPlan } from "@/app/(studio)/projets/actions";
import { uploadProjectFile } from "./upload";

export function PlanUpload({
  projectId,
  url,
  isPdf,
  locked,
}: {
  projectId: string;
  url: string | null;
  isPdf: boolean;
  locked: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    start(async () => {
      try {
        const path = await uploadProjectFile(projectId, file, "plan");
        const r = await setPlan(projectId, path);
        if (r.error) setError(r.error);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <div className="grid gap-3">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-line bg-bg">
          {isPdf ? (
            <span className="flex min-h-[120px] items-center justify-center gap-2 text-[13.5px] text-mute">
              <FileText className="size-5" aria-hidden /> Plan PDF — ouvrir
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Plan 2D" className="max-h-[360px] w-full object-contain" />
          )}
        </a>
      ) : (
        <button
          type="button"
          disabled={locked || pending}
          onClick={() => input.current?.click()}
          className="grid min-h-[150px] place-items-center gap-2 rounded-lg border border-dashed border-line-strong text-[13.5px] text-mute hover:border-fg/40 hover:text-fg disabled:opacity-50"
        >
          <span className="grid justify-items-center gap-2">
            <Upload className="size-6" strokeWidth={1.5} aria-hidden />
            {pending ? "Envoi…" : "Ajouter le plan 2D (PDF ou image)"}
          </span>
        </button>
      )}
      {url && !locked ? (
        <Button type="button" variant="secondary" disabled={pending} onClick={() => input.current?.click()} className="justify-self-start">
          <Upload className="size-4" aria-hidden />
          {pending ? "Envoi…" : "Remplacer le plan"}
        </Button>
      ) : null}
      <input
        ref={input}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {error ? <p className="text-[13px] text-bad">{error}</p> : null}
    </div>
  );
}
