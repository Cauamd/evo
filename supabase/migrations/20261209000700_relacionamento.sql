-- F3 T13: lembretes de aniversário e de cliente parado (avisos do sino) e melhores clientes.
-- O lucro bruto já vem em sales_summary/dashboard_metrics (profit_cents, só para quem vê custo: ADR 0007).

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('stock_low', 'receivable_due', 'subscription', 'birthday', 'customer_idle'));

-- A atualização existente vira "base"; a nova chama a base e depois cuida do relacionamento.
alter function public.refresh_notifications(uuid) rename to refresh_notifications_base;
revoke all on function public.refresh_notifications_base(uuid) from public, anon, authenticated;

create or replace function public.refresh_notifications(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.refresh_notifications_base(p_company);

  if public.module_enabled(p_company, 'customers') then
    -- Aniversário: hoje até 3 dias à frente. Some depois que passa.
    delete from public.notifications n
    where n.company_id = p_company and n.kind = 'birthday'
      and not exists (
        select 1 from public.customers c
        where c.id = n.ref_id and c.active and c.birthday is not null
          and ((make_date(extract(year from v_hoje)::int, extract(month from c.birthday)::int, least(extract(day from c.birthday)::int,
                 extract(day from (date_trunc('month', make_date(extract(year from v_hoje)::int, extract(month from c.birthday)::int, 1)) + interval '1 month - 1 day'))::int)))
               between v_hoje and v_hoje + 3));
    insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
    select p_company, 'birthday', 'birthday:' || c.id || ':' || extract(year from v_hoje)::int,
           case when d.dia = v_hoje then 'Hoje é aniversário de ' || split_part(c.name, ' ', 1)
                else 'Aniversário de ' || split_part(c.name, ' ', 1) || ' em ' || (d.dia - v_hoje) || case when d.dia - v_hoje = 1 then ' dia' else ' dias' end end,
           c.id
    from public.customers c
    cross join lateral (select make_date(extract(year from v_hoje)::int, extract(month from c.birthday)::int,
        least(extract(day from c.birthday)::int,
              extract(day from (date_trunc('month', make_date(extract(year from v_hoje)::int, extract(month from c.birthday)::int, 1)) + interval '1 month - 1 day'))::int)) as dia) d
    where c.company_id = p_company and c.active and c.birthday is not null and d.dia between v_hoje and v_hoje + 3
    on conflict (company_id, dedupe_key) do update set title = excluded.title
      where public.notifications.title is distinct from excluded.title;

    -- Cliente parado: já comprou, mas a última compra foi há mais de 60 dias.
    if public.module_enabled(p_company, 'sales') then
      delete from public.notifications n
      where n.company_id = p_company and n.kind = 'customer_idle'
        and not exists (
          select 1 from public.customers c
          join lateral (select max(s.sold_at) as ultima from public.sales s where s.customer_id = c.id and s.status = 'confirmed') u on true
          where c.id = n.ref_id and c.active and u.ultima is not null and u.ultima < now() - interval '60 days');
      insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
      select p_company, 'customer_idle', 'customer_idle:' || c.id,
             split_part(c.name, ' ', 1) || ' não compra há ' || (v_hoje - (u.ultima at time zone 'America/Sao_Paulo')::date) || ' dias',
             c.id
      from public.customers c
      join lateral (select max(s.sold_at) as ultima from public.sales s where s.customer_id = c.id and s.status = 'confirmed') u on true
      where c.company_id = p_company and c.active and u.ultima is not null and u.ultima < now() - interval '60 days'
      on conflict (company_id, dedupe_key) do nothing;
    end if;
  else
    delete from public.notifications where company_id = p_company and kind in ('birthday', 'customer_idle');
  end if;
end;
$$;
revoke all on function public.refresh_notifications(uuid) from public, anon;
grant execute on function public.refresh_notifications(uuid) to authenticated;

-- Melhores clientes do período, por valor comprado. Ignora vendas canceladas e vendas sem cliente.
create or replace function public.best_customers(p_company uuid, p_from date, p_to date, p_limit int default 10)
returns table (customer_id uuid, name text, sales_count bigint, total_cents bigint, last_sale_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) or not public.module_enabled(p_company, 'sales') then
    raise exception 'Você não tem acesso a este relatório.' using errcode = '42501';
  end if;
  return query
  select c.id, c.name, count(*)::bigint, sum(s.total_cents)::bigint, max(s.sold_at)
  from public.sales s join public.customers c on c.id = s.customer_id
  where s.company_id = p_company and s.status = 'confirmed'
    and s.sold_at >= p_from::timestamp at time zone 'America/Sao_Paulo'
    and s.sold_at < (p_to + 1)::timestamp at time zone 'America/Sao_Paulo'
  group by c.id, c.name
  order by sum(s.total_cents) desc, c.name
  limit least(greatest(p_limit, 1), 100);
end;
$$;
revoke all on function public.best_customers(uuid, date, date, int) from public, anon;
grant execute on function public.best_customers(uuid, date, date, int) to authenticated;
