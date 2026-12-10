"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { JournalStatut } from "@/lib/domain";
import { setStatut } from "./actions";

const NEXT: Record<JournalStatut, { to: JournalStatut; label: string; variant: "primary" | "secondary" | "ghost" }[]> = {
  proposé: [
    { to: "validé", label: "Valider", variant: "primary" },
    { to: "rejeté", label: "Rejeter", variant: "ghost" },
  ],
  validé: [
    { to: "appliqué", label: "Marquer appliqué", variant: "secondary" },
    { to: "proposé", label: "Annuler", variant: "ghost" },
  ],
  appliqué: [],
  rejeté: [{ to: "proposé", label: "Rouvrir", variant: "ghost" }],
};

export function StatutButtons({ id, statut }: { id: string; statut: JournalStatut }) {
  const [pending, start] = useTransition();
  const actions = NEXT[statut];
  if (!actions.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button key={a.to} variant={a.variant} disabled={pending} onClick={() => start(() => setStatut(id, a.to))}>
          {a.label}
        </Button>
      ))}
    </div>
  );
}
