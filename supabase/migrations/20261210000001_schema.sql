-- Studio OS — schéma initial (CLAUDE.md §5).
-- La base démarre vide : aucun projet, aucun client (règle §2.7).
-- Accès : uniquement l'équipe (table staff). Le portail client passe par le serveur avec un token signé.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Équipe autorisée (Abderafie + Zakaria)
-- ---------------------------------------------------------------------------
create table public.staff (
  email text primary key check (email = lower(email)),
  nom text,
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Clients & projets
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  ville text,
  contact text,
  telephone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  client_id uuid references public.clients (id) on delete set null,
  livrable text not null check (livrable in (
    'walkthrough', 'brand_film', 'offre', 'ugc', 'branding', 'rendu_reel', 'plan_3d', 'site'
  )),
  format text not null default '16:9' check (format in ('16:9', '9:16')),
  test boolean not null default true,
  plafond numeric(10, 2) not null default 0 check (plafond >= 0),
  ville text,
  preset text,
  look text,
  objectif text,
  audience text,
  faits text,
  finitions text,
  plan_path text,
  plan_sheet text,
  path_img text,
  path_ok boolean not null default false,
  final_path text,
  final_name text,
  montant numeric(12, 2),
  taxe text check (taxe in ('HT', 'TTC')),
  encaisse numeric(12, 2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_client_idx on public.projects (client_id);

create table public.refs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  path text not null,
  label text not null,
  ordre smallint not null check (ordre between 1 and 8),
  created_at timestamptz not null default now(),
  unique (project_id, ordre)
);

create table public.shots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  n smallint not null check (n >= 1),
  scene text,
  action text,
  move text,
  move_preview_path text,
  src_path text,
  img_path text,
  hf_img_id text,
  prompt_img text,
  valid_me boolean not null default false,
  valid_client boolean not null default false,
  chain boolean not null default false,
  clip_path text,
  hf_clip_id text,
  method text check (method in ('A', 'B')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, n)
);

-- ---------------------------------------------------------------------------
-- Jobs, logs, dépense
-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  action text not null check (action in ('plan3d', 'images', 'videos', 'montage')),
  shot_ids uuid[] not null default '{}',
  statut text not null default 'demandé' check (statut in ('demandé', 'en cours', 'terminé', 'bloqué', 'erreur')),
  raison text,
  cout numeric(10, 2) not null default 0,
  tentatives smallint not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index jobs_queue_idx on public.jobs (statut, created_at);
create index jobs_project_idx on public.jobs (project_id);

create table public.job_logs (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs (id) on delete cascade,
  at timestamptz not null default now(),
  ligne text not null
);
create index job_logs_job_idx on public.job_logs (job_id, at);

create table public.spend (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  etape text not null,
  moteur text not null,
  credits numeric(10, 2) not null check (credits >= 0),
  estime numeric(10, 2),
  at timestamptz not null default now()
);
create index spend_project_idx on public.spend (project_id);

-- ---------------------------------------------------------------------------
-- Bibliothèque & journal
-- ---------------------------------------------------------------------------
create table public.library (
  id text primary key,
  kind text not null check (kind in ('preset', 'look', 'prompt', 'ref', 'outil', 'regle')),
  titre text not null,
  statut text,
  body text not null default '',
  lien text,
  ordre integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index library_kind_idx on public.library (kind, ordre);

create table public.journal (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  type text not null check (type in ('défaut', 'retour client', 'idée', 'outil', 'veille')),
  statut text not null default 'proposé' check (statut in ('proposé', 'validé', 'appliqué', 'rejeté')),
  source text,
  section text,
  project_id uuid references public.projects (id) on delete set null,
  texte text not null,
  cause text,
  action text,
  lien text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_date_idx on public.journal (date desc);

-- ---------------------------------------------------------------------------
-- Portail client
-- ---------------------------------------------------------------------------
create table public.client_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now()
);

create table public.review_events (
  id uuid primary key default gen_random_uuid(),
  review_id uuid references public.client_reviews (id) on delete set null,
  shot_id uuid not null references public.shots (id) on delete cascade,
  decision text not null check (decision in ('validé', 'à revoir')),
  commentaire text,
  at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Réglages (une seule ligne)
-- ---------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  agent_name text,
  agent_logo_path text,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (true);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create trigger clients_touch before update on public.clients for each row execute function public.touch_updated_at();
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();
create trigger shots_touch before update on public.shots for each row execute function public.touch_updated_at();
create trigger library_touch before update on public.library for each row execute function public.touch_updated_at();
create trigger journal_touch before update on public.journal for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security : tout pour l'équipe, rien pour les autres.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'projects', 'refs', 'shots', 'jobs', 'job_logs', 'spend',
    'library', 'journal', 'client_reviews', 'review_events', 'settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())',
      t
    );
  end loop;
end $$;

alter table public.staff enable row level security;
create policy staff_read on public.staff for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------------------
-- Stockage : un bucket privé pour tous les fichiers des projets.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('studio', 'studio', false)
on conflict (id) do nothing;

create policy studio_staff_select on storage.objects for select to authenticated
  using (bucket_id = 'studio' and public.is_staff());
create policy studio_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'studio' and public.is_staff());
create policy studio_staff_update on storage.objects for update to authenticated
  using (bucket_id = 'studio' and public.is_staff());
create policy studio_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'studio' and public.is_staff());

-- Statut en direct (Realtime) pour les jobs et les shots.
alter publication supabase_realtime add table public.jobs, public.job_logs, public.shots;
