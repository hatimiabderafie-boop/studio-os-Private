# Studio OS — worker média

Service Python (Blender `bpy==5.3.1`, FFmpeg, Pillow) qui exécute les jobs de la table `jobs`.
Rien ne tourne sur l'ordinateur d'Abderafie (règle §2.3).

| Action | Module | Clé nécessaire |
|---|---|---|
| `plan3d` | `jobs_plan3d.py` → `reader.py` (2 lecteurs Claude + arbitre) → `planner.py` + `geometry.py` (trajet vérifié, 0 mur traversé) → `blender_render.py` (rendus + aperçus) → `topview.py` | Claude, sauf si une spec JSON est fournie dans l'app |
| `montage` | `jobs_montage.py` (FFmpeg, §12/§18/§20) | aucune |
| `images`, `videos` | Phase 3/4 | Higgsfield |

## File d'attente

`claim_job(worker)` (Postgres, `FOR UPDATE SKIP LOCKED`) : un job à la fois, battement toutes les 60 s,
reprise automatique d'un job abandonné après 15 min, 3 tentatives max. Chaque ligne de journal va dans `job_logs`.

## Déploiement Fly.io

```bash
cd worker
fly launch --no-deploy --copy-config --name studio-os-worker
fly secrets set SUPABASE_URL=https://jarnnrpawdftnkvzwmou.supabase.co SUPABASE_SERVICE_ROLE_KEY=... ANTHROPIC_API_KEY=...
fly deploy
```

Puis dans Vercel : `FLY_API_TOKEN` (token `fly tokens create deploy`) et `FLY_WORKER_APP=studio-os-worker`.

## Tester en local

```bash
pip install -r requirements.txt
python -m studio_worker.plan3d ../reference/blender/F3_A_exemple_spec.json /tmp/out --max-segments 2
python -m studio_worker.main --once   # traite un job puis s'arrête (nécessite SUPABASE_URL + clé service)
```

Variables utiles : `STUDIO_PREVIEW_STEP` (1 image sur N rendue pour les aperçus, défaut 2), `STUDIO_MAX_FRAMES` (tests).

## Alternative gratuite : GitHub Actions

`.github/workflows/worker.yml` lance le worker (`workflow_dispatch`), il traite la file puis s'arrête.
1. Repo → Settings → Secrets and variables → Actions : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (et `ANTHROPIC_API_KEY` quand disponible).
2. Token GitHub à droit fin (Fine-grained, ce repo seulement, **Actions : Read and write**) → Vercel `GITHUB_DISPATCH_TOKEN` (Sensitive).
Limite : runner 4 CPU, 6 h max par job ; rendu plus lent que Fly performance-8x, suffisant pour les tests.

## Tests

```bash
cd worker && pip install pytest && PYTHONPATH=. python -m pytest -q tests
```
