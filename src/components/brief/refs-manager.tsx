"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { addRef, deleteRef, relabelRef } from "@/app/(studio)/projets/actions";
import { MAX_REFS, REF_LABELS, type Ref } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { uploadProjectFile } from "./upload";

type RefView = Ref & { url?: string };

export function RefsManager({ projectId, refs, locked }: { projectId: string; refs: RefView[]; locked: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const full = refs.length >= MAX_REFS;
  const usedLabels = new Set(refs.map((r) => r.label));

  function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(undefined);
    const list = Array.from(files).slice(0, MAX_REFS - refs.length);
    start(async () => {
      for (const file of list) {
        try {
          const path = await uploadProjectFile(projectId, file, "ref");
          const r = await addRef(projectId, path, label || "Référence");
          if (r.error) {
            setError(r.error);
            break;
          }
        } catch (e) {
          setError((e as Error).message);
          break;
        }
      }
      setLabel("");
      if (input.current) input.current.value = "";
    });
  }

  return (
    <div className="grid gap-4">
      {refs.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {refs.map((r) => (
            <li key={r.id} className="overflow-hidden rounded-lg border border-line bg-bg">
              <div className="relative aspect-[4/3] bg-raised">
                {r.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.url} alt={r.label} className="absolute inset-0 size-full object-cover" />
                ) : null}
                {!locked ? (
                  <button
                    type="button"
                    aria-label={`Supprimer ${r.label}`}
                    onClick={() => start(() => deleteRef(projectId, r.id))}
                    className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-md bg-bg/80 text-mute backdrop-blur hover:text-bad"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                ) : null}
              </div>
              <input
                defaultValue={r.label}
                disabled={locked}
                aria-label="Étiquette"
                onBlur={(e) => e.target.value !== r.label && start(() => relabelRef(projectId, r.id, e.target.value))}
                className="w-full border-t border-line bg-transparent px-2.5 py-2 text-[13px] text-fg outline-none focus:bg-raised disabled:text-mute"
              />
            </li>
          ))}
        </ul>
      ) : null}

      {!locked && !full ? (
        <div className="grid gap-3 rounded-lg border border-dashed border-line-strong p-3">
          <div className="flex flex-wrap gap-1.5">
            {REF_LABELS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLabel(l)}
                className={cn(
                  "min-h-[34px] rounded-md border px-2.5 text-[12.5px] font-medium",
                  label === l ? "border-fg/60 bg-raised text-fg" : "border-line text-mute hover:text-fg",
                  usedLabels.has(l) && label !== l && "opacity-50",
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Étiquette (ex. Sol)"
              className="min-h-[44px] flex-1 rounded-lg border border-line bg-bg px-3 text-[16px] text-fg outline-none placeholder:text-faint focus:border-line-strong md:text-[14px]"
            />
            <button
              type="button"
              disabled={pending}
              onClick={() => input.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-[13.5px] font-medium text-fg hover:bg-raised disabled:opacity-50"
            >
              <ImagePlus className="size-4" aria-hidden />
              {pending ? "Envoi…" : "Ajouter une image"}
            </button>
          </div>
          <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        </div>
      ) : null}
      <p className="text-[12px] text-faint">
        {refs.length} / {MAX_REFS} références. Logos, finitions et matériaux sont conservés à l&apos;identique.
      </p>
      {error ? <p className="text-[13px] text-bad">{error}</p> : null}
    </div>
  );
}
