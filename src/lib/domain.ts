import type { Tone } from "@/components/ui/chip";

export const LIVRABLES = [
  { value: "walkthrough", label: "Walkthrough IA", video: true },
  { value: "brand_film", label: "Brand film", video: true },
  { value: "offre", label: "Vidéo offre", video: true },
  { value: "ugc", label: "UGC présentateur", video: true },
  { value: "branding", label: "Branding résidence", video: true },
  { value: "rendu_reel", label: "Rendu → réel", video: false },
  { value: "plan_3d", label: "Plan → 3D", video: false },
  { value: "site", label: "Site résidence", video: false },
] as const;

export type Livrable = (typeof LIVRABLES)[number]["value"];

export function livrableLabel(v: string | null | undefined) {
  return LIVRABLES.find((l) => l.value === v)?.label ?? v ?? "";
}

export const FORMATS = ["16:9", "9:16"] as const;

export const REF_LABELS = ["Sol", "Cuisine", "Salle de bain", "Chambre", "Séjour", "Façade", "Mobilier", "Lumière"];
export const MAX_REFS = 8;

export type Project = {
  id: string;
  nom: string;
  client_id: string | null;
  livrable: Livrable;
  format: "16:9" | "9:16";
  test: boolean;
  plafond: number;
  ville: string | null;
  preset: string | null;
  look: string | null;
  objectif: string | null;
  audience: string | null;
  faits: string | null;
  finitions: string | null;
  plan_path: string | null;
  plan_sheet: string | null;
  path_img: string | null;
  path_ok: boolean;
  path_report: PathReport | null;
  spec: Record<string, unknown> | null;
  brief_ok: boolean;
  final_path: string | null;
  montant: number | null;
  taxe: "HT" | "TTC" | null;
  encaisse: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PathReport = {
  verdict: "OK" | "À REFAIRE";
  errors: string[];
  warnings: string[];
  walls_crossed: number;
  points?: number;
  segments?: number;
  seconds_total?: number;
  fixes?: string[];
};

export type Client = {
  id: string;
  nom: string;
  ville: string | null;
  contact: string | null;
  telephone: string | null;
  notes: string | null;
};

export type Ref = { id: string; project_id: string; path: string; label: string; ordre: number };

/** Les 4 étapes du projet. Une étape s'ouvre quand la précédente est finie. */
export const STEPS = [
  { n: 1, key: "brief", label: "Brief", hint: "Plan, finitions, références" },
  { n: 2, key: "plan3d", label: "Plan → 3D", hint: "Trajet caméra à valider" },
  { n: 3, key: "images", label: "Images", hint: "Validation moi + client" },
  { n: 4, key: "film", label: "Film", hint: "Clips, montage, livraison" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

export function stepState(p: Pick<Project, "brief_ok" | "path_ok" | "final_path">, imagesOk = false) {
  const done: Record<StepKey, boolean> = {
    brief: p.brief_ok,
    plan3d: p.path_ok,
    images: imagesOk,
    film: Boolean(p.final_path),
  };
  const open: Record<StepKey, boolean> = {
    brief: true,
    plan3d: done.brief,
    images: done.plan3d,
    film: done.images,
  };
  const current = (STEPS.find((s) => !done[s.key])?.key ?? "film") as StepKey;
  return { done, open, current };
}

export const JOURNAL_TYPES = ["défaut", "retour client", "idée", "outil", "veille"] as const;
export const JOURNAL_STATUTS = ["proposé", "validé", "appliqué", "rejeté"] as const;
export type JournalStatut = (typeof JOURNAL_STATUTS)[number];

export function journalTone(s: string): Tone {
  if (s === "validé") return "blue";
  if (s === "appliqué") return "ok";
  if (s === "rejeté") return "bad";
  return "warn";
}

export type JournalEntry = {
  id: string;
  date: string;
  type: (typeof JOURNAL_TYPES)[number];
  statut: JournalStatut;
  source: string | null;
  section: string | null;
  project_id: string | null;
  texte: string;
  cause: string | null;
  action: string | null;
  lien: string | null;
};

export function fmtCredits(n: number) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n);
}

export function fmtMad(n: number | null | undefined) {
  if (n == null) return "—";
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n) + " DH";
}
