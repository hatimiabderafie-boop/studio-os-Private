-- Seuls les emails de la table staff peuvent avoir un compte.
-- Double sécurité : même si les inscriptions restent ouvertes côté Auth, la base refuse tout autre email.
create or replace function public.guard_staff_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.staff s where s.email = lower(new.email)) then
    raise exception 'Studio OS : email non autorisé';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_staff_signup on auth.users;
create trigger guard_staff_signup
  before insert on auth.users
  for each row execute function public.guard_staff_signup();
