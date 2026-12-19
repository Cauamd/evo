-- Unidades (web): complemento da visão consolidada, por unidade ativa:
-- recebido hoje (sem fiado), pessoas ativas na equipe e os 3 itens mais vendidos do mês.
-- Só leitura, com o mesmo acesso de units_overview.
create or replace function public.units_detail(p_company uuid, p_month date default null)
returns table (unit_id uuid, received_today_cents bigint, staff_count int, top_items text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_mes date := date_trunc('month', coalesce(p_month, v_hoje))::date;
  v_ini timestamptz := v_mes::timestamp at time zone 'America/Sao_Paulo';
  v_fim timestamptz := (v_mes + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
  v_dia timestamptz := v_hoje::timestamp at time zone 'America/Sao_Paulo';
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if not (public.can(p_company, 'see_reports') or public.can_screen(p_company, 'dashboard')) then
    raise exception 'Seu acesso não libera esta tela. Peça ao dono.' using errcode = '42501';
  end if;
  return query
  select u.id,
    coalesce((
      select sum(p.amount_cents) from public.sale_payments p
      join public.sales s on s.id = p.sale_id
      where s.unit_id = u.id and s.status = 'confirmed' and p.method <> 'store_credit'
        and s.sold_at >= v_dia and s.sold_at < v_dia + interval '1 day'), 0)::bigint,
    -- cadastro da equipe é só do dono
    case when public.has_role(p_company, 'owner') then (select count(*) from public.employees e where e.unit_id = u.id and e.active)::int end,
    coalesce((
      select array_agg(t.nome order by t.total desc, t.nome) from (
        select max(i.description) as nome, sum(i.total_cents) as total
        from public.sale_items i join public.sales s on s.id = i.sale_id
        where s.unit_id = u.id and s.status = 'confirmed' and s.sold_at >= v_ini and s.sold_at < v_fim
        group by i.product_id order by 2 desc limit 3) t), '{}')
  from public.units u
  where u.company_id = p_company and u.active
  order by u.is_main desc, u.name;
end;
$$;
revoke all on function public.units_detail(uuid, date) from public, anon;
grant execute on function public.units_detail(uuid, date) to authenticated;
