# Studio OS — cahier des charges pour Claude Code

Tu construis **Studio OS** : l'application de production d'un studio vidéo IA immobilier au Maroc. Ce fichier est la référence du projet. Lis-le en entier avant de coder, puis lis `docs/AV-WF-01_Video_Production_Workflow_v5.1.pdf` (la règle de travail du studio) et les fichiers de `reference/`.

## 1. Qui et pourquoi

- **Propriétaire :** Abderafie Hatimi, co-fondateur et Creative Director de HA REAL ESTATE AGENCY (offre vidéo immobilier) et de NEXT SPARK (devis). Associé : son frère Zakaria.
- **Langue :** l'interface est en français. L'agent personnel répond en darija marocaine écrite en lettres latines, comme Abderafie écrit, termes techniques en français. Abderafie lit mal les longs textes en français : interface courte, claire, visuelle.
- **Objectif :** il donne un plan 2D, des finitions (texte + images de référence) et un brief. Le système fait tout le reste automatiquement. Il ne s'arrête que pour les validations humaines : le trajet caméra, puis les images réalistes (par lui, puis par son client).
- **Livrables :** Walkthrough IA (priorité n°1), Brand film, Vidéo offre, UGC présentateur, Branding résidence, Rendu → réel (images), Plan → 3D (images), Site résidence (plus tard).

## 2. Règles non négociables

1. **AV-WF-01 v5.1 est la source unique.** Séquence §2.3, arrêts §2.4, dépense §4.3, faits §1.3, prompts §8, lecture du plan §9, montage §12, route géométrie contrôlée §16.2, normes §18, contrôle qualité §19, livraison §20. Ne jamais inventer un pipeline parallèle.
2. **Aucune dépense sans plafond.** Chaque projet a un plafond de crédits. Estimer avant chaque appel payant, journaliser chaque appel, avertir à 80 %, refuser au-delà. Aucune génération payante sans action explicite d'Abderafie (bouton ou demande claire à l'agent).
3. **Rien de lourd sur l'ordinateur d'Abderafie.** Blender, FFmpeg, transcription : tout côté serveur. Seuls les fichiers finis lui arrivent.
4. **Musique : piste sous licence uniquement.** Jamais de musique synthétisée. Pas de piste fournie → export sans musique, et le dire.
5. **Faits :** une cote, un prix, une surface, un nom ne sont jamais inventés. Une cote illisible est « illisible ». Les placeholders `[ ]` bloquent l'export.
6. **Identité :** logos, visages, vêtements et finitions des références conservés à l'identique.
7. **Ne jamais pré-remplir de projets ou de clients.** La base démarre vide, sauf la bibliothèque (`reference/library_seed.json`).
8. **Secrets :** clés API uniquement dans les variables d'environnement, jamais dans le code ni dans le dépôt.

## 3. Ce qui existe déjà (prototype) et ce qu'on en a appris

`reference/prototype/studio_os_hub_prototype.html` est un prototype fonctionnel construit comme page claude.ai. Garde ses idées, pas son architecture.

**À garder :**
- Projet en **4 étapes** avec une seule grande action par étape : ① Brief → ② Plan → 3D → ③ Images → ④ Film. Une étape ne s'ouvre que quand la précédente est finie.
- Brief = plan 2D + finitions écrites + jusqu'à 8 images de référence étiquetées (« Sol », « Cuisine »…).
- Validation par image : boutons « Moi » et « Client », « Refaire » une image, « Le client a tout validé ».
- Mode test (modèles les moins chers) activé par défaut sur un nouveau projet.
- Barre de crédits dépensés / plafond visible en haut du projet.
- Journal d'évolution (défaut, retour client, idée, outil, veille → proposé / validé / appliqué / rejeté). La bibliothèque ne change que quand une entrée est validée.
- Agent personnel avec **nom et logo choisis par Abderafie**, qui connaît le studio et agit (créer/modifier un projet, lancer une production, valider, ouvrir une vue, noter au journal).
- Menu : Projets · Bibliothèque · Journal · Clients & finances.

**Ce qui ne marchait pas (raisons de la réécriture) :**
- Page sans réseau : impossible d'appeler Higgsfield ou d'afficher des images externes → chaque bouton lançait une session IA dans le cloud, lent et fragile.
- Pas de file d'attente, pas de reprise automatique, pas de vrai serveur.
- Le client ne pouvait pas valider lui-même.
- Retour d'Abderafie sur le design : « mkhrb9 » (désorganisé) dès qu'il y a trop d'éléments. Il veut : **organisé, peu d'éléments par écran, de vrais boutons, des couleurs nettes**, comme les logiciels pros qu'il a vus chez ses clients. Une page = une chose à faire.

## 4. Architecture cible

| Couche | Choix | Rôle |
|---|---|---|
| Front | Next.js (App Router, TypeScript), Tailwind, shadcn/ui | Interface PC + téléphone, installable (PWA) |
| Données | Supabase : Postgres, Auth, Storage, Realtime | Projets, plans, images, vidéos, statut en direct |
| Jobs | File d'attente Postgres (ou pg-boss / Inngest) | Chaque action = job avec reprises et journal |
| Worker média | Service Python dans Docker (Fly.io, Railway ou Render) : `bpy==5.3.1`, FFmpeg, Pillow, OpenCV | Plan → 3D, rendus, aperçus de mouvement, montage |
| Génération | API Higgsfield (images Seedream 5.5, vidéo Kling 4.0, Seedance 2.5) | Images réalistes et clips |
| Vérification + agent | API Claude (vision + outils) | Lecteurs du plan, vérificateurs, agent personnel |
| Messagerie | Bird (WhatsApp) | Notifications et agent sur WhatsApp (phase 5) |
| Hébergement | Vercel (front), Supabase (données), worker séparé | |

À vérifier avant de coder la génération : la documentation officielle de l'API Higgsfield (authentification, endpoints, upload de médias, webhooks ou polling, facturation séparée de l'abonnement). Ne rien supposer.

## 5. Modèle de données (Postgres)

- `clients` (id, nom, ville, contact, téléphone, notes)
- `projects` (id, nom, client_id, livrable, format 16:9|9:16, test bool, plafond, ville, preset, look, objectif, audience, faits text, finitions text, plan_path, plan_sheet text, path_img, path_ok bool, final_path, final_name, montant, taxe HT|TTC, encaissé, notes, created_at, updated_at)
- `refs` (id, project_id, path, label, ordre) — 8 max par projet
- `shots` (id, project_id, n, scene, action, move text, move_preview_path, src_path (rendu 3D), img_path, hf_img_id, prompt_img, valid_me, valid_client, chain, clip_path, hf_clip_id, method A|B, note)
- `jobs` (id, project_id, action plan3d|images|videos|montage, shot_ids, statut demandé|en cours|terminé|bloqué|erreur, raison, coût, started_at, finished_at)
- `job_logs` (job_id, at, ligne)
- `spend` (id, project_id, job_id, étape, moteur, crédits, at) — remplace le texte « étape | moteur | crédits » du prototype
- `library` (id, kind preset|look|prompt|ref|outil|regle, titre, statut, body, lien, ordre) — seed : `reference/library_seed.json`
- `journal` (id, date, type, statut, source, section, project_id, texte, cause, action, lien)
- `client_reviews` (id, project_id, token, expires_at) + `review_events` (shot_id, décision, commentaire, at)
- `settings` (agent_name, agent_logo_path)

Row Level Security : Abderafie et Zakaria ont tout ; le portail client n'accède qu'aux images de son projet via un token signé.

## 6. Le pipeline (le cœur)

La logique détaillée du prototype est dans `reference/prompts/production_agent_prototype.md`. Elle devient du code. Résumé :

### Règles centrales du Walkthrough
1. Les plans sont les **points de passage d'un seul trajet caméra continu**. Image n = fin du clip n-1 = début du clip n. N images → N-1 clips.
2. **Le mouvement ne vient jamais d'une description libre.** Il est calculé dans le modèle 3D construit aux cotes du plan, rendu en vidéo d'aperçu, validé par Abderafie, puis reproduit par l'IA.
3. Rien de payant avant que le trajet soit validé.

### Étapes
| Action | Ce que fait le système | Coût |
|---|---|---|
| plan3d | 2 lecteurs Claude indépendants lisent le plan (fiche §9.1) → comparaison → JSON → Blender (`reference/blender/build.py`, étendre au besoin) → vérificateur géométrie + trajet → rendus par point de passage, aperçu vidéo 3D par segment, vue de dessus avec le trajet, description chiffrée de chaque mouvement | 0 |
| validation trajet | Abderafie regarde la vue de dessus et les aperçus, clique « Valider le trajet » | 0 |
| images | Seedream 5.5 avec [rendu, références] + prompt §8.2 ; même lumière partout ; vérificateur Claude (géométrie, finitions, raccord entre images voisines) ; 1 régénération max | 1 cr (test 1K) / 1,5 cr (2K) par image |
| validation | Moi + Client sur chaque image (portail client) | 0 |
| videos | Méthode A : Kling 4.0 « video-edit » avec l'aperçu 3D comme base + images n et n+1 ; vérificateur image par image contre l'aperçu ; échec → Méthode B : Seedance 2.5 « omni_reference » (début, fin, aperçu 3D en référence de mouvement) | A : 12,5 cr (720p) / 18,75 cr (1080p) ; B : 35 cr (720p) |
| montage | FFmpeg : walkthrough collé sans coupure, cartes de pièce depuis les faits, « Images non contractuelles », normes §18, vérificateur planche contact + §19 | 0 |

Prix relevés le 10/12/2026 via Higgsfield : à re-vérifier par l'API d'estimation avant chaque appel.

### Vérificateurs
Chaque contrôle est fait par un appel Claude séparé qui n'a pas produit l'élément contrôlé (lecture du plan, géométrie, trajet, image, clip, montage). Il rend un verdict structuré (OK / À REFAIRE + cause). Une seule nouvelle tentative avec la cause corrigée ; ensuite on garde le meilleur et on écrit la raison sur le plan.

## 7. Agent personnel

- Nom et logo choisis dans Réglages. Bouton flottant sur toutes les pages, panneau de discussion à droite, micro (Web Speech / dictée navigateur).
- Construit avec l'API Claude + outils serveur : `voir_projet`, `creer_projet`, `modifier_projet`, `lancer_production`, `valider`, `ouvrir`, `noter_journal`, `etat_studio`.
- Il annonce le coût avant toute génération payante et ne lance que sur demande claire. Il ne coche « Client » que si Abderafie dit que le client a validé.
- Phase 5 : le même agent sur WhatsApp via Bird (numéro d'Abderafie uniquement).

## 8. Portail client

- Lien signé par projet (expiration), sans compte.
- Le client voit les images réalistes en grand, valide ou commente chaque image. Interface en français, très simple, logo HA REAL ESTATE AGENCY.
- Plus tard : la vidéo finale à valider de la même façon.

## 9. Design

- **Dark mode uniquement**, palette noir / blanc professionnelle (style Linear, Vercel dashboard, Notion). Décision d'Abderafie du 10/12/2026 : l'ancien thème clair (fond #f4f6fb, menu #0f172a) est abandonné.
- Couleurs (tokens dans `src/app/globals.css`) : fond #09090b, menu et barres #0e0e11, cartes #131316, survol/actif #1c1c21, bordures #232329, texte #ededef, texte secondaire #8f8f99.
- **Bleu #3d6bff uniquement pour le bouton d'action principale (CTA)**, et pour les statuts. Élément actif du menu ou d'un onglet : gris clair sur fond #1c1c21, jamais bleu.
- Statuts en pastille avec point : vert validé, orange à faire, rouge bloqué, violet en réserve, bleu info.
- Cartes à bordure fine, sans ombre, coins 12 px. Polices : Inter Tight (titres) + Inter.
- Une page = une chose à faire. Peu d'éléments. Grands boutons pour l'action principale. Mobile d'abord pour la validation et l'agent.
- Projet : en-tête (nom, chips, barre de crédits) → 4 étapes cliquables → contenu de l'étape avec une grande action en haut.

## 10. Phases et critères d'acceptation

| Phase | Contenu | Terminé quand |
|---|---|---|
| 0 | Dépôt, Next.js, Supabase, Auth (Abderafie + Zakaria), déploiement Vercel, seed bibliothèque | L'app est en ligne, connexion OK, bibliothèque visible |
| 1 | Projets, clients, brief (plan, finitions, références), journal, finances, design §9 | Créer un projet complet depuis le téléphone en moins de 2 minutes |
| 2 | Worker plan3d : lecture double, Blender, trajet, aperçus, vérificateur, validation du trajet | Sur un vrai plan, vue de dessus + aperçus corrects, 0 mur traversé |
| 3 | Images + vérificateur + validation + portail client + plafond + journal de dépense | Le client valide depuis son téléphone ; dépense exacte au crédit près |
| 4 | Clips A/B + vérificateur + montage + livraison §20 | Un walkthrough test de 4 images sans saut visible aux raccords |
| 5 | Agent personnel (web + voix) puis WhatsApp | « Créer un projet test » et « Lance les images » fonctionnent par la voix |
| 6 | Veille hebdomadaire (propositions au Journal), pilotes §21 | Chaque défaut trouvé devient une entrée du Journal |

Avant chaque phase : montrer le plan à Abderafie en phrases courtes et attendre son GO. Après chaque phase : déployer et lui donner le lien.

## 11. Fichiers de référence

- `docs/AV-WF-01_Video_Production_Workflow_v5.1.pdf` — règle de travail complète (27 pages).
- `reference/prototype/studio_os_hub_prototype.html` — prototype (UI 4 étapes, agent, journal).
- `reference/blender/build.py` — générateur Blender headless (JSON → murs, ouvertures, matériaux, mobilier, caméras, rendus, `--walk` pour le parcours). Pièges connus : solveurs booléens Blender 5 = EXACT/MANIFOLD/FLOAT ; verre `visible_shadow=False` sinon le soleil est bloqué ; `use_fast_gi=False` sinon plafonds noirs ; le compositeur GPU ne sort pas de passe depth en headless (utiliser Depth Anything si besoin).
- `reference/blender/F3_A_exemple_spec.json` — exemple de spec d'appartement F3 avec trajet.
- `reference/library_seed.json` — presets P1–P7, looks, prompts §8, références analysées, boîte à outils.
- `reference/prompts/production_agent_prototype.md` — logique de production détaillée.
