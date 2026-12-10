"use client";

import { useState, useTransition } from "react";
import { Check, CircleDashed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reopenBrief, validateBrief } from "@/app/(studio)/projets/actions";
import { cn } from "@/lib/utils";

export function BriefAction({
  projectId,
  ok,
  pathOk,
  checks,
}: {
  projectId: string;
  ok: boolean;
  pathOk: boolean;
  checks: { label: string; done: boolean; optional?: boolean }[];
}) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const ready = checks.every((c) => c.done || c.optional);

  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 md:flex-row md:items-center md:justify-between md:p-5">
      <div className="grid gap-2">
        <h2 className="text-[17px]">{ok ? "Brief validé" : "Compléter le brief"}</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {checks.map((c) => (
            <li key={c.label} className={cn("flex items-center gap-1.5 text-[13px]", c.done ? "text-fg" : "text-mute")}>
              {c.done ? <Check className="size-3.5 text-ok" strokeWidth={3} aria-hidden /> : <CircleDashed className="size-3.5" aria-hidden />}
              {c.label}
            </li>
          ))}
        </ul>
        {error ? <p className="text-[13px] text-bad">{error}</p> : null}
      </div>
      {ok ? (
        !pathOk ? (
          <Button variant="ghost" disabled={pending} onClick={() => start(() => reopenBrief(projectId))}>
            Modifier le brief
          </Button>
        ) : null
      ) : (
        <Button
          variant="primary"
          size="lg"
          disabled={!ready || pending}
          onClick={() =>
            start(async () => {
              const r = await validateBrief(projectId);
              setError(r.error);
            })
          }
        >
          {pending ? "Validation…" : "Valider le brief"}
        </Button>
      )}
    </div>
  );
}
