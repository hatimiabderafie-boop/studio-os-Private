import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import type { createClient } from "@/lib/supabase/server";
import { JOURNAL_TYPES, LIVRABLES, livrableLabel, stepState, STEPS } from "@/lib/domain";
import { requestPlan3d, validatePath } from "@/app/(studio)/projets/[id]/plan3d-actions";
import { requestImages, requestVideos, setValidation } from "@/app/(studio)/projets/[id]/images-actions";

type Supa = Awaited<ReturnType<typeof createClient>>;
export type ToolOutcome = { result: unknown; navigate?: string; changed?: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pages que l'agent peut ouvrir. */
const PAGES = ["/projets", "/projets/nouveau", "/bibliotheque", "/journal", "/journal/nouveau", "/clients", "/clients/nouveau", "/reglages"];

const MODIFIABLE = ["nom", "plafond", "format", "ville", "objectif", "audience", "faits", "finitions", "notes", "test", "montant", "encaisse"] as const;

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "etat_studio",
    description:
      "État du studio : liste des projets (étape en cours, crédits dépensés / plafond), nombre d'entrées du journal à valider. Appelle-le d'abord quand on te demande où en sont les projets.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
  {
    name: "voir_projet",
    description: "Détail d'un projet : brief, faits, finitions, références, étape, crédits, finances. `projet` = nom (ou partie du nom) ou id.",
    input_schema: {
      type: "object",
      properties: { projet: { type: "string" } },
      required: ["projet"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "creer_projet",
    description:
      "Crée un projet (mode test activé automatiquement). Le plafond de crédits est obligatoire : s'il n'a pas été donné, demande-le avant d'appeler. Ne crée un projet que sur demande claire.",
    input_schema: {
      type: "object",
      properties: {
        nom: { type: "string" },
        livrable: { type: "string", enum: LIVRABLES.map((l) => l.value) },
        plafond: { type: "number", description: "Plafond de crédits Higgsfield, > 0" },
        format: { type: "string", enum: ["16:9", "9:16"] },
        client: { type: "string", description: "Nom du client (créé s'il n'existe pas). Optionnel." },
        ville: { type: "string" },
      },
      required: ["nom", "livrable", "plafond"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "modifier_projet",
    description:
      "Modifie des champs d'un projet. Ne mets que les champs à changer. N'invente jamais un fait (cote, prix, surface, nom) : écris seulement ce qu'Abderafie a dit ; inconnu → [ ].",
    input_schema: {
      type: "object",
      properties: {
        projet: { type: "string" },
        nom: { type: "string" },
        plafond: { type: "number" },
        format: { type: "string", enum: ["16:9", "9:16"] },
        ville: { type: "string" },
        objectif: { type: "string" },
        audience: { type: "string" },
        faits: { type: "string", description: "Texte complet des faits (remplace l'ancien)" },
        finitions: { type: "string", description: "Texte complet des finitions (remplace l'ancien)" },
        notes: { type: "string" },
        test: { type: "boolean", description: "Mode test (modèles les moins chers)" },
        montant: { type: "number", description: "Montant facturé en DH" },
        encaisse: { type: "number", description: "Montant encaissé en DH" },
      },
      required: ["projet"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "valider",
    description:
      "Valide une étape. `brief` = le brief ; `trajet` = le trajet caméra (seulement si Abderafie a regardé la vue de dessus et les aperçus) ; `image_moi` / `image_client` = une image réaliste, numéro dans `image`. Ne valide `image_client` que si Abderafie dit que le client a validé.",
    input_schema: {
      type: "object",
      properties: {
        projet: { type: "string" },
        quoi: { type: "string", enum: ["brief", "trajet", "image_moi", "image_client"] },
        image: { anyOf: [{ type: "integer" }, { type: "null" }], description: "Numéro de l'image (image_moi / image_client), sinon null." },
      },
      required: ["projet", "quoi", "image"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "lancer_production",
    description:
      "Lance une action de production (plan3d, images, videos, montage). Avant toute action payante (images, videos) tu dois annoncer le coût estimé et attendre un OUI clair ; ne mets `confirme: true` qu'après ce OUI.",
    input_schema: {
      type: "object",
      properties: {
        projet: { type: "string" },
        action: { type: "string", enum: ["plan3d", "images", "videos", "montage"] },
        confirme: { type: "boolean" },
      },
      required: ["projet", "action", "confirme"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "ouvrir",
    description: `Ouvre une page de l'application pour Abderafie. Pages : ${PAGES.join(", ")}, ou un projet (donne son nom dans \`projet\`).`,
    input_schema: {
      type: "object",
      properties: { page: { type: "string" }, projet: { type: "string" } },
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "noter_journal",
    description: "Ajoute une entrée au Journal d'évolution (statut « proposé »).",
    input_schema: {
      type: "object",
      properties: {
        type: { type: "string", enum: [...JOURNAL_TYPES] },
        texte: { type: "string" },
        cause: { type: "string" },
        action: { type: "string" },
        section: { type: "string", description: "Section AV-WF-01, ex. §8.2" },
        projet: { type: "string" },
      },
      required: ["type", "texte"],
      additionalProperties: false,
    },
    strict: true,
  },
];

type Row = Record<string, unknown>;

async function findProject(supabase: Supa, ref: string) {
  const q = ref.trim();
  if (UUID.test(q)) {
    const { data } = await supabase.from("projects").select("*").eq("id", q).maybeSingle();
    return data ? { project: data as Row } : { error: "Projet introuvable." };
  }
  const { data } = await supabase.from("projects").select("*").ilike("nom", `%${q.replace(/[%_]/g, "")}%`).limit(6);
  const rows = (data ?? []) as Row[];
  if (rows.length === 1) return { project: rows[0] };
  const exact = rows.find((r) => String(r.nom).toLowerCase() === q.toLowerCase());
  if (exact) return { project: exact };
  if (rows.length === 0) return { error: `Aucun projet ne correspond à « ${q} ».` };
  return { error: "Plusieurs projets correspondent, précise lequel.", choix: rows.map((r) => r.nom) };
}

async function spendOf(supabase: Supa, id: string) {
  const { data } = await supabase.from("project_spend").select("depense").eq("project_id", id).maybeSingle();
  return Number(data?.depense ?? 0);
}

function etape(p: Row) {
  const s = stepState(p as never);
  return STEPS.find((x) => x.key === s.current)?.label ?? "";
}

export async function runTool(supabase: Supa, name: string, input: Row): Promise<ToolOutcome> {
  switch (name) {
    case "etat_studio": {
      const [{ data: projects }, { data: spend }, { count }] = await Promise.all([
        supabase.from("projects").select("id, nom, livrable, plafond, test, brief_ok, path_ok, final_path, client:clients(nom)").order("updated_at", { ascending: false }),
        supabase.from("project_spend").select("project_id, depense"),
        supabase.from("journal").select("id", { count: "exact", head: true }).eq("statut", "proposé"),
      ]);
      const dep = new Map((spend ?? []).map((s) => [s.project_id as string, Number(s.depense)]));
      return {
        result: {
          projets: (projects ?? []).map((p) => ({
            id: p.id,
            nom: p.nom,
            client: (p.client as unknown as { nom: string } | null)?.nom ?? null,
            livrable: livrableLabel(p.livrable as string),
            etape: etape(p),
            credits: `${dep.get(p.id as string) ?? 0} / ${p.plafond}`,
            mode_test: p.test,
          })),
          journal_a_valider: count ?? 0,
        },
      };
    }

    case "voir_projet": {
      const f = await findProject(supabase, String(input.projet ?? ""));
      if (!f.project) return { result: f };
      const p = f.project;
      const [{ data: refs }, { data: client }, depense] = await Promise.all([
        supabase.from("refs").select("label").eq("project_id", p.id as string).order("ordre"),
        p.client_id ? supabase.from("clients").select("nom").eq("id", p.client_id as string).maybeSingle() : Promise.resolve({ data: null }),
        spendOf(supabase, p.id as string),
      ]);
      return {
        result: {
          id: p.id,
          nom: p.nom,
          client: client?.nom ?? null,
          livrable: livrableLabel(p.livrable as string),
          format: p.format,
          ville: p.ville,
          etape: etape(p),
          brief_valide: p.brief_ok,
          plan_2d: Boolean(p.plan_path),
          finitions: p.finitions,
          faits: p.faits,
          objectif: p.objectif,
          audience: p.audience,
          references: (refs ?? []).map((r) => r.label),
          mode_test: p.test,
          credits: { depense, plafond: p.plafond },
          finances: { montant: p.montant, taxe: p.taxe, encaisse: p.encaisse },
          notes: p.notes,
        },
      };
    }

    case "creer_projet": {
      const plafond = Number(input.plafond);
      if (!(plafond > 0)) return { result: { error: "Plafond obligatoire (> 0)." } };
      if (!LIVRABLES.some((l) => l.value === input.livrable)) return { result: { error: "Livrable inconnu." } };
      let clientId: string | null = null;
      if (typeof input.client === "string" && input.client.trim()) {
        const nom = input.client.trim();
        const { data: existing } = await supabase.from("clients").select("id").ilike("nom", nom).maybeSingle();
        if (existing) clientId = existing.id as string;
        else {
          const { data, error } = await supabase.from("clients").insert({ nom }).select("id").single();
          if (error) return { result: { error: "Client non créé." } };
          clientId = data.id as string;
        }
      }
      const { data, error } = await supabase
        .from("projects")
        .insert({
          nom: String(input.nom).trim(),
          livrable: input.livrable,
          plafond,
          format: input.format ?? "16:9",
          ville: input.ville ?? null,
          client_id: clientId,
          test: true,
        })
        .select("id")
        .single();
      if (error) return { result: { error: "Projet non créé." } };
      return { result: { ok: true, id: data.id, mode_test: true }, navigate: `/projets/${data.id}`, changed: true };
    }

    case "modifier_projet": {
      const f = await findProject(supabase, String(input.projet ?? ""));
      if (!f.project) return { result: f };
      const patch: Row = {};
      for (const k of MODIFIABLE) if (input[k] !== undefined) patch[k] = input[k];
      if (Object.keys(patch).length === 0) return { result: { error: "Rien à modifier." } };
      if (patch.plafond !== undefined) {
        const dep = await spendOf(supabase, f.project.id as string);
        if (!(Number(patch.plafond) > 0) || Number(patch.plafond) < dep)
          return { result: { error: `Plafond invalide (déjà dépensé : ${dep}).` } };
      }
      const { error } = await supabase.from("projects").update(patch).eq("id", f.project.id as string);
      if (error) return { result: { error: "Modification refusée." } };
      return { result: { ok: true, modifie: Object.keys(patch) }, changed: true };
    }

    case "valider": {
      const f = await findProject(supabase, String(input.projet ?? ""));
      if (!f.project) return { result: f };
      const p = f.project;
      if (input.quoi === "trajet") {
        const r = await validatePath(p.id as string);
        return { result: r, changed: !r.error };
      }
      if (input.quoi === "image_moi" || input.quoi === "image_client") {
        const { data: shot } = await supabase.from("shots").select("id").eq("project_id", p.id as string).eq("n", Number(input.image)).maybeSingle();
        if (!shot) return { result: { error: `Image ${input.image ?? "?"} introuvable.` } };
        const r = await setValidation(p.id as string, shot.id, input.quoi === "image_moi" ? "me" : "client", true);
        return { result: r, changed: !r.error };
      }
      if (p.brief_ok) return { result: { ok: true, deja: true } };
      const manque: string[] = [];
      if ((p.livrable === "walkthrough" || p.livrable === "plan_3d") && !p.plan_path) manque.push("plan 2D");
      if (!String(p.finitions ?? "").trim()) manque.push("finitions");
      if (manque.length) return { result: { error: `Brief incomplet : ${manque.join(", ")}.` } };
      const { error } = await supabase.from("projects").update({ brief_ok: true, brief_ok_at: new Date().toISOString() }).eq("id", p.id as string);
      if (error) return { result: { error: "Validation refusée." } };
      return { result: { ok: true }, changed: true };
    }

    case "lancer_production": {
      const f = await findProject(supabase, String(input.projet ?? ""));
      if (!f.project) return { result: f };
      const id = f.project.id as string;
      if (input.action === "plan3d") {
        const r = await requestPlan3d(id);
        return { result: { lance: !r.error, ...r }, changed: !r.error };
      }
      if (input.action === "images") {
        if (!input.confirme) return { result: { lance: false, raison: "Annonce d'abord le coût et attends un OUI clair." } };
        const r = await requestImages(id, null);
        return { result: { lance: !r.error, ...r }, changed: !r.error };
      }
      if (input.action === "videos") {
        if (!input.confirme) return { result: { lance: false, raison: "Annonce d'abord le coût et attends un OUI clair." } };
        const r = await requestVideos(id);
        return { result: { lance: !r.error, ...r }, changed: !r.error };
      }
      return { result: { lance: false, raison: "Le montage se lance depuis l'étape Film." } };
    }

    case "ouvrir": {
      if (typeof input.projet === "string" && input.projet.trim()) {
        const f = await findProject(supabase, input.projet);
        if (!f.project) return { result: f };
        return { result: { ok: true }, navigate: `/projets/${f.project.id}` };
      }
      const page = String(input.page ?? "");
      if (!PAGES.includes(page)) return { result: { error: `Page inconnue. Pages : ${PAGES.join(", ")}` } };
      return { result: { ok: true }, navigate: page };
    }

    case "noter_journal": {
      let projectId: string | null = null;
      if (typeof input.projet === "string" && input.projet.trim()) {
        const f = await findProject(supabase, input.projet);
        if (!f.project) return { result: f };
        projectId = f.project.id as string;
      }
      const { error } = await supabase.from("journal").insert({
        type: input.type,
        texte: input.texte,
        cause: input.cause ?? null,
        action: input.action ?? null,
        section: input.section ?? null,
        project_id: projectId,
        source: "agent",
        statut: "proposé",
      });
      if (error) return { result: { error: "Entrée non ajoutée." } };
      return { result: { ok: true, statut: "proposé" }, changed: true };
    }
  }
  return { result: { error: `Outil inconnu : ${name}` } };
}
