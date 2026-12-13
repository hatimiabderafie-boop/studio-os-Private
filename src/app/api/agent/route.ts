import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runTool, TOOLS } from "@/lib/agent/tools";

export const maxDuration = 60;

const MODEL = "claude-opus-5-5";
const MAX_STEPS = 8;

type Msg = Anthropic.Beta.BetaMessageParam;

function systemPrompt(agentName: string) {
  return `Tu es ${agentName}, l'agent personnel d'Abderafie Hatimi, Creative Director de HA REAL ESTATE AGENCY (studio vidéo IA immobilier au Maroc). Son associé est son frère Zakaria.

Langue : réponds en darija marocaine écrite en lettres latines, comme Abderafie écrit (ex. « wakha, dert lik projet »), avec les termes techniques en français. Phrases courtes, pas de longs paragraphes : Abderafie lit mal les longs textes. Pas de markdown lourd ; listes courtes si besoin.

Tu connais Studio OS :
- Projet en 4 étapes : ① Brief (plan 2D, finitions, faits, références) → ② Plan → 3D (trajet caméra validé par Abderafie) → ③ Images (validation Moi + Client) → ④ Film.
- Règle de travail : AV-WF-01 v5.1, source unique.
- Livrables : Walkthrough IA (priorité), Brand film, Vidéo offre, UGC présentateur, Branding résidence, Rendu → réel, Plan → 3D, Site résidence.

Règles strictes :
1. Aucune génération payante sans demande claire. Avant images/vidéos, annonce le coût estimé (images : 1 cr en test 1K, 1,5 cr en 2K ; clips : 12,5 cr 720p méthode A, 35 cr méthode B) et attends un OUI.
2. Tout projet a un plafond de crédits ; s'il manque, demande-le.
3. Ne jamais inventer un fait (cote, prix, surface, nom). Inconnu → « [ ] ».
4. Ne coche « Client » que si Abderafie dit que le client a validé.
5. Musique : uniquement une piste sous licence fournie.
6. Plan → 3D, images et clips passent par le worker. Chaque appel payant est refusé si le plafond du projet serait dépassé. Si le worker répond « bloqué » (clé Higgsfield ou Anthropic absente, connecteur pas encore écrit), dis-le tel quel, sans faire semblant. Clips : échelle Kling 3.0 → Kling O3 (video-edit sur l'aperçu 3D) → Seedance 2.5. L'API Higgsfield facture en dollars (solde séparé de l'abonnement).
7. Utilise les outils pour lire et agir ; ne prétends jamais avoir fait une action que l'outil n'a pas confirmée.
8. Quand tu as créé un projet ou ouvert une page, dis-le en une phrase.`;
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const { data: staff } = await supabase.rpc("is_staff");
  if (!staff) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Clé Anthropic manquante : ajoute ANTHROPIC_API_KEY dans Vercel." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { messages?: Msg[] } | null;
  const messages = Array.isArray(body?.messages) ? [...body.messages] : [];
  if (messages.length === 0 || messages.length > 200) {
    return NextResponse.json({ error: "Conversation invalide." }, { status: 400 });
  }

  const { data: settings } = await supabase.from("settings").select("agent_name").maybeSingle();
  const agentName = settings?.agent_name?.trim() || "Agent";

  const client = new Anthropic();
  let navigate: string | undefined;
  let changed = false;

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium" },
        system: [{ type: "text", text: systemPrompt(agentName), cache_control: { type: "ephemeral" } }],
        tools: TOOLS,
        messages,
      });

      messages.push({ role: "assistant", content: response.content as Anthropic.Beta.BetaContentBlockParam[] });

      if (response.stop_reason === "refusal") break;
      if (response.stop_reason !== "tool_use") break;

      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        try {
          const out = await runTool(supabase, block.name, (block.input ?? {}) as Record<string, unknown>);
          if (out.navigate) navigate = out.navigate;
          if (out.changed) changed = true;
          results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(out.result) });
        } catch {
          results.push({ type: "tool_result", tool_use_id: block.id, content: "Erreur interne de l'outil.", is_error: true });
        }
      }
      messages.push({ role: "user", content: results });
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "Clé Anthropic invalide." }, { status: 502 });
    }
    if (e instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Trop de demandes, réessaie dans une minute." }, { status: 429 });
    }
    if (e instanceof Anthropic.APIError) {
      return NextResponse.json({ error: `Erreur Claude (${e.status}).` }, { status: 502 });
    }
    return NextResponse.json({ error: "Erreur réseau." }, { status: 502 });
  }

  return NextResponse.json({ messages, navigate, changed });
}
