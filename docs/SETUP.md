# Mise en route — Phase 0

## Structure

| Dossier | Rôle |
|---|---|
| `src/app/` | Pages Next.js (App Router). `(studio)/` = pages privées, `connexion/` = login, `auth/confirm` = arrivée du lien de l'email |
| `src/proxy.ts` | Rafraîchit la session Supabase et renvoie vers `/connexion` si pas connecté |
| `src/lib/supabase/` | Clients Supabase (serveur, proxy) |
| `src/components/` | Menu, composants UI (style shadcn) |
| `supabase/migrations/` | Schéma §5 + RLS + bucket `studio` + seed de la bibliothèque |
| `supabase/templates/magic_link.html` | Email de connexion (code à 6 chiffres + lien) |
| `scripts/gen_library_seed.py` | Regénère la migration de seed de la bibliothèque |

## Variables d'environnement

Voir `.env.example`. Local : copier en `.env.local`. Vercel : Project → Settings → Environment Variables.

| Nom | Où | Secret |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + local | non |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel + local | non (protégé par RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Fly (worker) + Vercel (images du portail client), type Sensitive | **oui** |
| `ANTHROPIC_API_KEY` | Vercel (agent personnel) + worker (lecteurs du plan, vérificateurs) | **oui** |
| `HIGGSFIELD_API_KEY` | worker (images et clips), format `key_id:key_secret` (console.higgsfield.ai). L'API facture en **dollars**, solde séparé de l'abonnement | **oui** |
| `HIGGSFIELD_IMAGE_MODEL` / `HIGGSFIELD_KLING_MODE` | worker : `grok` (défaut) ou `qwen` ; `std` (défaut) ou `pro` | non |
| `CLAUDE_VERIFIER_MODEL` | worker (défaut `claude-sonnet-5-5`) | non |
| `GITHUB_DISPATCH_TOKEN` | Vercel (lancer le worker GitHub Actions, droit Actions : write sur le repo) | **oui** |
| `FLY_API_TOKEN` | Vercel (réveiller le worker) | **oui** |
| `FLY_WORKER_APP` | Vercel (`studio-os-worker`) | non |
| `SUPABASE_URL` | Fly (worker) | non |

## Supabase (une fois)

1. Appliquer `supabase/migrations/*.sql` dans l'ordre (`npx supabase db push` ou SQL Editor).
2. Auth → Sign In / Providers : **désactiver « Allow new users to sign up »**.
3. Auth → URL Configuration : Site URL = URL Vercel ; Redirect URLs = `https://studio-os*.vercel.app/**` (déjà fait).
4. Email de connexion : modèle Supabase par défaut (lien). Le plan gratuit interdit de modifier le modèle sans SMTP personnel. Avec un SMTP (ex. Resend), coller `supabase/templates/magic_link.html`. Le flux est « implicit » : le lien marche dans n'importe quel navigateur (Gmail, Safari, app installée).
   Limite du SMTP par défaut : quelques emails par heure, et seulement vers les membres de l'organisation Supabase. Un SMTP personnel sera nécessaire pour Zakaria et pour le portail client.
5. Donner l'accès : `insert into public.staff (email, nom) values ('email', 'Nom');`. Le compte se crée à la première connexion ; tout email hors `staff` est refusé par le trigger `guard_staff_signup`.

## Sécurité

- Chaque table a la RLS : accès complet si l'email connecté est dans `staff`, rien sinon.
- Un compte ne peut exister que pour un email de `staff` (trigger sur `auth.users`), même si les inscriptions restent ouvertes côté Auth.
- Le portail client (Phase 3) passera par le serveur avec un token signé (`client_reviews`).

## Local

```bash
npm install
npm run dev
```

## Worker média (Phase 2+)

Deux options (voir `worker/README.md`) : GitHub Actions (gratuit, `.github/workflows/worker.yml`, secrets du repo `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`) ou Fly.io. Résumé : `fly launch --no-deploy` dans `worker/`, secrets avec `fly secrets set`, puis `fly deploy`.
Le worker s'arrête seul après 10 min sans job ; l'app le réveille à chaque nouveau job (`FLY_API_TOKEN`).
