# Mise en route — Phase 0

## Structure

| Dossier | Rôle |
|---|---|
| `src/app/` | Pages Next.js (App Router). `(studio)/` = pages privées, `connexion/` = login, `auth/confirm` = lien de l'email |
| `src/proxy.ts` | Rafraîchit la session Supabase et renvoie vers `/connexion` si pas connecté |
| `src/lib/supabase/` | Clients Supabase (serveur, proxy) |
| `src/components/` | Menu, composants UI (style shadcn) |
| `supabase/migrations/` | Schéma §5 + RLS + bucket `studio` + seed de la bibliothèque |
| `supabase/templates/magic_link.html` | Email de connexion (code à 6 chiffres + lien) |
| `scripts/` | `gen_library_seed.py` (regénère le seed), `add-staff.mjs` (donne l'accès à un membre) |

## Variables d'environnement

Voir `.env.example`. Local : copier en `.env.local`. Vercel : Project → Settings → Environment Variables.

| Nom | Où | Secret |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + local | non |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel + local | non (protégé par RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | local / serveur uniquement | **oui** |

## Supabase (une fois)

1. Appliquer `supabase/migrations/*.sql` dans l'ordre (`npx supabase db push` ou SQL Editor).
2. Auth → Sign In / Providers : **désactiver « Allow new users to sign up »**.
3. Auth → URL Configuration : Site URL = URL Vercel ; Redirect URLs = `https://<url>/auth/confirm`.
4. Auth → Email Templates → Magic Link : coller `supabase/templates/magic_link.html`.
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
