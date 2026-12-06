-- Evo, Fase 0 (T6): lista da equipe com e-mail e nome, só para o dono.
-- company_members guarda só user_id; o e-mail vive em auth.users, que o cliente não lê.

create or replace function public.company_team(p_company uuid)
returns table (user_id uuid, email text, name text, role text, active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         u.email::text,
         coalesce(u.raw_user_meta_data ->> 'name', ''),
         m.role,
         m.active
  from public.company_members m
  join auth.users u on u.id = m.user_id
  where m.company_id = p_company
    and public.has_role(p_company, 'owner')
  order by (m.role = 'owner') desc, m.created_at;
$$;

revoke all on function public.company_team(uuid) from public, anon;
grant execute on function public.company_team(uuid) to authenticated;
