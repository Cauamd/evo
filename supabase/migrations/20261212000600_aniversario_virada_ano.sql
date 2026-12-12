-- T7 (correções da vistoria): o aviso de aniversário funciona na virada do ano.
-- Antes, o aniversário era calculado só dentro do ano de hoje: em 30/12 quem faz aniversário em 01/01
-- não aparecia. Agora vale a PRÓXIMA data do aniversário (este ano ou o próximo) e a chave do aviso
-- usa o ano dessa data.

-- Aniversário no ano dado (29/02 vira 28/02 em ano que não é bissexto).
create or replace function public.birthday_in_year(p_birthday date, p_year int)
returns date
language sql
immutable
set search_path = ''
as $$
  select make_date(p_year, extract(month from p_birthday)::int,
    least(extract(day from p_birthday)::int,
          extract(day from (make_date(p_year, extract(month from p_birthday)::int, 1) + interval '1 month - 1 day'))::int));
$$;

-- Próxima data de aniversário a partir de hoje (hoje conta).
create or replace function public.next_birthday(p_birthday date, p_hoje date)
returns date
language sql
immutable
set search_path = ''
as $$
  select case when public.birthday_in_year(p_birthday, extract(year from p_hoje)::int) >= p_hoje
              then public.birthday_in_year(p_birthday, extract(year from p_hoje)::int)
              else public.birthday_in_year(p_birthday, extract(year from p_hoje)::int + 1) end;
$$;
revoke all on function public.birthday_in_year(date, int), public.next_birthday(date, date) from public, anon;
grant execute on function public.birthday_in_year(date, int), public.next_birthday(date, date) to authenticated;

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
    -- Aniversário: hoje até 3 dias à frente (a próxima data, mesmo na virada do ano). Some depois que passa.
    delete from public.notifications n
    where n.company_id = p_company and n.kind = 'birthday'
      and not exists (
        select 1 from public.customers c
        where c.id = n.ref_id and c.active and c.birthday is not null
          and public.next_birthday(c.birthday, v_hoje) between v_hoje and v_hoje + 3);
    insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
    select p_company, 'birthday', 'birthday:' || c.id || ':' || extract(year from d.dia)::int,
           case when d.dia = v_hoje then 'Hoje é aniversário de ' || split_part(c.name, ' ', 1)
                else 'Aniversário de ' || split_part(c.name, ' ', 1) || ' em ' || (d.dia - v_hoje) || case when d.dia - v_hoje = 1 then ' dia' else ' dias' end end,
           c.id
    from public.customers c
    cross join lateral (select public.next_birthday(c.birthday, v_hoje) as dia) d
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
