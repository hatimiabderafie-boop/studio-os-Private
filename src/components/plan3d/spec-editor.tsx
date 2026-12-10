"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveSpec } from "@/app/(studio)/projets/[id]/plan3d-actions";

/** Spec JSON (format F3_A) : sert à tester sans lecture du plan, ou à corriger une lecture. */
export function SpecEditor({ projectId, initial, locked }: { projectId: string; initial: string; locked: boolean }) {
  const [text, setText] = useState(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: boolean }>({});
  const [pending, start] = useTransition();
  return (
    <details className="rounded-card border border-line bg-surface p-4 open:pb-5">
      <summary className="cursor-pointer text-[14px] font-medium text-fg">Spec du modèle (avancé)</summary>
      <p className="mt-2 text-[13px] text-mute">
        Pièces, ouvertures et trajet en JSON (format F3_A). Vide = le plan 2D est lu automatiquement.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={locked}
        spellCheck={false}
        className="mt-3 h-64 w-full rounded-lg border border-line bg-bg p-3 font-mono text-[12px] text-fg focus:border-acc focus:outline-none"
        placeholder='{"rooms": [...], "openings": [...], "walkthrough": {"waypoints": [...]}}'
      />
      <div className="mt-3 flex items-center gap-3">
        <Button
          disabled={pending || locked}
          onClick={() =>
            start(async () => {
              const r = await saveSpec(projectId, text);
              setMsg(r);
            })
          }
        >
          {pending ? "Enregistrement…" : "Enregistrer la spec"}
        </Button>
        {msg.error ? <span className="text-[13px] text-bad">{msg.error}</span> : null}
        {msg.ok ? <span className="text-[13px] text-ok">Enregistrée</span> : null}
      </div>
    </details>
  );
}
