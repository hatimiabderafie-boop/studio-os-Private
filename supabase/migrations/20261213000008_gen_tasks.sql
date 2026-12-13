-- Mode « crédits du plan via session planifiée » : le worker prépare des tâches, une session
-- avec le connecteur Higgsfield les exécute, le worker récupère, vérifie et range les fichiers.
alter table public.projects add column if not exists gen_mode text not null default 'session' check (gen_mode in ('session', 'api'));

create table if not exists public.gen_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  shot_id uuid not null references public.shots (id) on delete cascade,
  kind text not null check (kind in ('image', 'clip')),
  model text not null,
  attempt smallint not null default 1,
  prompt text not null,
  input_urls jsonb not null default '[]',   -- liens signés (24 h) : rendu 3D, références, images n et n+1, aperçu
  aspect text not null default '16:9',
  seconds smallint,
  est_credits numeric(10, 2) not null,
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed', 'collected', 'rejected')),
  result_url text,
  credits_spent numeric(10, 2),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gen_tasks_project_idx on public.gen_tasks (project_id, status);
alter table public.gen_tasks enable row level security;
create policy gen_tasks_staff on public.gen_tasks for all using (public.is_staff()) with check (public.is_staff());
