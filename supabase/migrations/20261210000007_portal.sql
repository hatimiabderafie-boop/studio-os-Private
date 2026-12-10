-- Phase 3 : portail client (CLAUDE.md §8).
-- Le client n'a pas de compte : il présente un token (client_reviews) et ne voit que les images
-- de SON projet déjà validées par Abderafie. Tout passe par ces deux fonctions (security definer).

create or replace function public.portal_view(p_token text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'review_id', r.id,
    'project', p.nom,
    'client', c.nom,
    'format', p.format,
    'expires_at', r.expires_at,
    'shots', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'n', s.n,
        'scene', s.scene,
        'img_path', s.img_path,
        'valid_client', s.valid_client,
        'decision', (select e.decision from review_events e where e.shot_id = s.id order by e.at desc limit 1),
        'commentaire', (select e.commentaire from review_events e where e.shot_id = s.id order by e.at desc limit 1)
      ) order by s.n)
      from shots s
      where s.project_id = p.id and s.img_path is not null and s.valid_me
    ), '[]'::jsonb)
  )
  from client_reviews r
  join projects p on p.id = r.project_id
  left join clients c on c.id = p.client_id
  where r.token = p_token and r.expires_at > now();
$$;

create or replace function public.portal_decide(p_token text, p_shot uuid, p_decision text, p_comment text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_review client_reviews;
  v_shot shots;
  v_comment text := nullif(left(trim(coalesce(p_comment, '')), 1000), '');
begin
  if p_decision not in ('validé', 'à revoir') then
    raise exception 'décision invalide';
  end if;
  select * into v_review from client_reviews where token = p_token and expires_at > now();
  if not found then
    raise exception 'lien expiré ou invalide';
  end if;
  select * into v_shot from shots
   where id = p_shot and project_id = v_review.project_id and img_path is not null and valid_me;
  if not found then
    raise exception 'image introuvable';
  end if;

  insert into review_events (review_id, shot_id, decision, commentaire)
  values (v_review.id, v_shot.id, p_decision, v_comment);
  update shots set valid_client = (p_decision = 'validé') where id = v_shot.id;

  if p_decision = 'à revoir' then
    insert into journal (type, statut, source, project_id, texte)
    values ('retour client', 'proposé', 'portail client', v_review.project_id,
            'Image ' || v_shot.n || coalesce(' (' || v_shot.scene || ')', '') || ' à revoir'
              || coalesce(' : ' || v_comment, '.'));
  end if;
  return true;
end;
$$;

revoke all on function public.portal_view(text) from public;
revoke all on function public.portal_decide(text, uuid, text, text) from public;
grant execute on function public.portal_view(text) to anon, authenticated, service_role;
grant execute on function public.portal_decide(text, uuid, text, text) to anon, authenticated, service_role;
