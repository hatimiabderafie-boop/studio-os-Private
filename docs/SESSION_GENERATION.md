# Génération par session planifiée (crédits du plan)

Mode par défaut (`projects.gen_mode = 'session'`). Le worker ne génère rien : il prépare des tâches dans `gen_tasks`,
une session Claude avec le connecteur Higgsfield les exécute (crédits du **plan**, pas le solde API), puis le worker
collecte, vérifie et range. Mode API : `gen_mode = 'api'` (solde en dollars, voir `docs/SETUP.md`).

## Cycle
1. Dans l'app : « Lancer les images » (ou les vidéos). Le worker crée des tâches `pending` (liens signés 24 h) et s'arrête.
   Le plafond du projet compte la dépense **et** les tâches ouvertes : trop cher → refusé avant de préparer.
2. La session planifiée exécute les tâches (prompt ci-dessous), écrit `result_url` + `credits_spent`, statut `done`.
3. Dans l'app : relancer le même bouton. Le worker télécharge, vérifie (Claude), range. « À REFAIRE » → nouvelle tâche
   (image : 1 retry ; clip : palier suivant Kling 3.0 → Kling O3 → Seedance 2.5).
4. Répéter 2–3 jusqu'à `en_attente = 0`.

## Prompt de la tâche planifiée (copie-colle)
> Tu exécutes des tâches de génération Higgsfield pour Studio OS. Plafond dur de CE passage : **CAP crédits** (somme des
> crédits réellement dépensés). Projet : **PROJECT_ID**.
> 1. Lis les tâches : `select id, kind, model, prompt, input_urls, aspect, seconds, est_credits from gen_tasks
>    where project_id='PROJECT_ID' and status='pending' order by created_at` (API de gestion Supabase, `database/query`).
> 2. Avant chaque tâche : `balance` Higgsfield. Si (crédits déjà dépensés + est_credits) > CAP, ARRÊTE-TOI et dis-le.
> 3. Passe la tâche à `running`. Importe les `input_urls` (`media_import_url`), génère avec le modèle demandé
>    (`image` = image réaliste ; `kling_3` = Kling v3.0 std ; `kling_o3` = Kling 3.0 Omni std ; `seedance_25` = Seedance 2.5 720p),
>    **son coupé**, durée `seconds`, format `aspect`, le prompt tel quel. Trouve l'identifiant du modèle avec `models_explore`.
> 4. Attends le résultat. `credits_spent` = différence de `balance` avant/après. Écris `result_url`, `credits_spent`, `status='done'`.
>    En cas d'échec : `status='failed'`, `error`. Ne relance JAMAIS une tâche échouée toi-même.
> 5. Ne touche à aucune autre table, ne modifie jamais un prompt, ne génère rien qui ne soit pas une tâche `pending`.
> 6. Termine par un résumé : tâches faites, crédits dépensés, tâches restantes.

## Règles
- Aucune génération sans ton action : une tâche n'existe que si tu as cliqué sur « Lancer » ; le plafond par passage est dans le prompt.
- Les prix de référence sont dans `worker/studio_worker/models.py` (`SESSION_PRICE`) : à re-vérifier avec `estimate_video_cost`.
  Le prix Kling 3.0 Omni a été relevé pour `image_reference`, pas pour `video-edit` sur l'aperçu 3D.
