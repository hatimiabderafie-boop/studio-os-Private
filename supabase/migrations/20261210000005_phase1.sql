-- Phase 1 : le brief se valide explicitement ; le plafond est obligatoire (> 0) à la création côté app.
alter table public.projects add column if not exists brief_ok boolean not null default false;
alter table public.projects add column if not exists brief_ok_at timestamptz;

-- Total dépensé par projet (lecture rapide pour la barre de crédits).
create or replace view public.project_spend with (security_invoker = true) as
  select p.id as project_id, coalesce(sum(s.credits), 0)::numeric(10, 2) as depense
  from public.projects p
  left join public.spend s on s.project_id = p.id
  group by p.id;

grant select on public.project_spend to authenticated;
