import type { Tone } from "@/components/ui/chip";

export type LibraryKind = "preset" | "look" | "prompt" | "ref" | "outil" | "regle";

export type LibraryItem = {
  id: string;
  kind: LibraryKind;
  titre: string;
  statut: string | null;
  body: string;
  lien: string | null;
  ordre: number;
};

export const KINDS: { kind: LibraryKind; label: string }[] = [
  { kind: "preset", label: "Presets" },
  { kind: "look", label: "Looks" },
  { kind: "prompt", label: "Prompts" },
  { kind: "ref", label: "Références" },
  { kind: "outil", label: "Outils" },
  { kind: "regle", label: "Règles" },
];

export function isKind(v: string | undefined): v is LibraryKind {
  return KINDS.some((k) => k.kind === v);
}

/** Couleurs de statut §9 : vert validé, orange à faire, rouge bloqué, violet en réserve. */
export function statusTone(statut: string | null): Tone {
  const s = (statut ?? "").toLowerCase();
  if (!s) return "neutral";
  if (s.includes("écarté")) return "bad";
  if (s.includes("réserve")) return "vio";
  if (s.includes("verrouillé") || s.startsWith("adopté")) return "ok";
  if (s.includes("brouillon") || s.includes("tester") || s.includes("améliorer") || s.includes("proposé")) return "warn";
  return "blue";
}
