-- Phase 2 : file d'attente des jobs (reprise automatique) + résultats plan3d.

alter table public.projects
  add column if not exists spec jsonb,            -- modèle de l'appartement (format F3_A), lu du plan ou fourni
  add column if not exists path_report jsonb,     -- verdict du vérificateur de trajet
  add column if not exists path_ok_at timestamptz;

alter table public.jobs
  add column if not exists result jsonb,
  add column if not exists heartbeat_at timestamptz,
  add column if not exists worker text;

-- Un seul job actif par projet et par action.
create unique index if not exists jobs_one_active_idx
  on public.jobs (project_id, action) where statut in ('demandé', 'en cours');

-- Le worker (clé service) prend le prochain job. Un job « en cours » sans signe de vie
-- depuis 15 min est repris (3 tentatives max), sinon il passe en erreur.
create or replace function public.claim_job(p_worker text)
returns setof public.jobs
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.jobs
     set statut = case when tentatives >= 3 then 'erreur' else 'demandé' end,
         raison = case when tentatives >= 3 then 'Worker arrêté 3 fois : abandon.' else 'Reprise automatique.' end,
         finished_at = case when tentatives >= 3 then now() else null end
   where statut = 'en cours'
     and coalesce(heartbeat_at, started_at) < now() - interval '15 minutes';

  return query
  update public.jobs j
     set statut = 'en cours',
         started_at = now(),
         heartbeat_at = now(),
         tentatives = j.tentatives + 1,
         worker = p_worker,
         raison = null
   where j.id = (
     select id from public.jobs
      where statut = 'demandé'
      order by created_at
      for update skip locked
      limit 1
   )
  returning j.*;
end;
$$;

revoke all on function public.claim_job(text) from public, anon, authenticated;
grant execute on function public.claim_job(text) to service_role;

-- Le worker utilise la clé service : il lui faut les droits sur les tables.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
