# Studio OS

Application de production d'un studio vidéo IA immobilier (HA REAL ESTATE AGENCY / NEXT SPARK).

**Point de départ :** lis `CLAUDE.md`, puis `docs/AV-WF-01_Video_Production_Workflow_v5.1.pdf` et les fichiers de `reference/`.

| Dossier | Contenu |
|---|---|
| `CLAUDE.md` | Cahier des charges complet : règles, architecture, modèle de données, pipeline, phases |
| `PREMIER_MESSAGE.txt` | Message à coller dans Claude Code pour démarrer |
| `docs/` | AV-WF-01 v5.1 — la règle de travail du studio, source unique · `SETUP.md` |
| `src/`, `supabase/` | Application Studio OS (Next.js + Supabase) |
| `reference/prototype/` | Prototype fonctionnel (UI en 4 étapes, agent, journal) |
| `reference/blender/` | Générateur Blender headless + exemple de spec d'appartement |
| `reference/library_seed.json` | Presets P1–P7, looks, prompts §8, références analysées, boîte à outils |
| `reference/prompts/` | Logique de production détaillée (trajet 3D, vérificateurs, méthodes A/B) |

Mise en route technique : `docs/SETUP.md`.

Aucune clé API dans ce dépôt. Les secrets vont dans les variables d'environnement.
