-- Droits explicites (les nouveaux projets Supabase n'en donnent plus par défaut).
-- La RLS (is_staff) décide ensuite ligne par ligne. anon n'a rien : le portail client passe par le serveur.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.clients, public.projects, public.refs, public.shots, public.jobs, public.job_logs,
  public.spend, public.library, public.journal, public.client_reviews, public.review_events, public.settings
to authenticated;
grant select on public.staff to authenticated;
grant usage, select on all sequences in schema public to authenticated;
